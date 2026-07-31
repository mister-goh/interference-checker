/**
 * IBM Plex 서브셋 생성기 → public/fonts/*.woff2
 *
 * 왜 필요한가:
 *   `npm run build:offline`은 file:// 더블클릭용 단일 HTML을 만든다(vite.config.ts 참고).
 *   네트워크가 없으므로 CDN 불가, unicode-range 분할도 불가(파일이 쪼개지면 file://에서 깨짐).
 *   폰트는 단일 woff2로 base64 인라인되어야 하는데, Plex Sans KR 전체는 428KB다.
 *
 * 이 앱의 한글은 열거 가능하다: 사용자 입력은 라틴/숫자(화학식·CAS·화합물명)이고
 * 한글은 전부 소스 안의 고정 UI 문구다. 그래서 소스에서 실제 쓰는 음절만 뽑아 서브셋한다.
 *
 * 서브셋에 빠진 글자가 있어도 안전하다 — index.css의 font-family 스택이
 * 'Malgun Gothic'으로 폴백하므로 두부(tofu)가 아니라 시스템 폰트로 degrade한다.
 *
 * 한글 UI 문구를 추가/수정했다면: npm run fonts:subset
 * 산출물은 src/fonts/에 커밋한다 (빌드 재현성 — CI에서 폰트 생성 불필요).
 *
 * public/이 아니라 src/인 이유: public/은 vite 에셋 파이프라인을 우회해서 그대로 복사된다.
 * 그러면 assetsInlineLimit이 적용되지 않아 오프라인 빌드에서 폰트가 별도 파일로 남고,
 * file://에서 깨진다. src/에 두고 index.css가 상대경로로 참조해야 vite가 인라인해준다.
 */
import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import subsetFont from 'subset-font'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = path.join(ROOT, 'src', 'fonts')

// 서체는 두 개뿐이다.
//   Sans KR  — 한글 UI 전부 (이 앱 텍스트의 대부분)
//   Mono     — 데이터(m/z·존재비·화학식·CAS)이자 디스플레이(제목·큰 숫자).
//
// Condensed를 쓰지 않는 이유: Condensed에는 한글이 없다. 이 앱의 섹션 라벨은
// 전부 한글이라("배경 매트릭스", "측정 모드 가용성") 디스플레이 서체가 정작
// UI가 쓰인 언어를 못 그린다. 역할이 제목 하나로 쪼그라들어 15KB 값을 못한다.
// 대신 Mono를 크게·자간 좁혀 디스플레이로 쓴다 — 계측기 판독창의 레지스터.
const KR_SRC = 'node_modules/@ibm/plex-sans-kr/fonts/complete/woff2/hinted'
const MONO_SRC = 'node_modules/@ibm/plex-mono/fonts/complete/woff2'

/** 라틴 본문 + 숫자 + 구두점. 모든 서브셋의 공통 바닥. */
const LATIN =
  ' !"#$%&\'()*+,-./0123456789:;<=>?@' +
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`' +
  'abcdefghijklmnopqrstuvwxyz{|}~' +
  ' ©°±·×÷–—‘’“”…‰′″€'

/**
 * 이 앱의 도메인 문자.
 *   위첨자 ⁰-⁹⁺⁻ : 동위원소 질량수와 이온 전하 (⁴⁰Ar³⁵Cl⁺)
 *   아래첨자 ₀-₉  : 분자 첨자 (⁴⁰Ar₂⁺, NH₃, O₂, H₂)
 *   화살표·기호   : UI 글리프
 *
 * 확인된 사실: IBM Plex 전 서체에 U+207A(⁺)·U+207B(⁻) 글리프가 없다.
 * 소스에서 ⁺는 203회 쓰이지만(이온 전하) 서브셋에 포함되지 않고 폴백된다.
 * 아래 목록에 남겨둔 건 무해하고(없는 글리프는 조용히 무시됨), 나중에 Plex가
 * 추가하거나 서체를 바꿀 때 자동으로 반영되게 하기 위함.
 */
const DOMAIN =
  '⁰¹²³⁴⁵⁶⁷⁸⁹' + // ⁰¹²³⁴⁵⁶⁷⁸⁹
  '⁺⁻⁼⁽⁾' +                               // ⁺⁻⁼⁽⁾
  '₀₁₂₃₄₅₆₇₈₉' + // ₀₁₂₃₄₅₆₇₈₉
  '←→↑↓⇄' +                               // ←→↑↓⇄
  '•▲▼●■✓✗⚠⚛' +       // •▲▼●■✓✗⚠⚛
  '☀☾☆★≡≈≠≤≥'         // ☀☾☆★≡≈≠≤≥

/** src 트리와 index.html에서 실제 쓰이는 한글 음절/자모를 모은다. */
async function collectHangul() {
  const chars = new Set()
  const HANGUL = /[가-힣㄰-㆏ᄀ-ᇿ]/g

  async function walk(dir) {
    for (const entry of await readdir(dir)) {
      const p = path.join(dir, entry)
      if ((await stat(p)).isDirectory()) {
        await walk(p)
        continue
      }
      if (!/\.(tsx?|html|css)$/.test(entry)) continue
      const text = await readFile(p, 'utf8')
      for (const m of text.match(HANGUL) ?? []) chars.add(m)
    }
  }

  await walk(path.join(ROOT, 'src'))
  for (const m of (await readFile(path.join(ROOT, 'index.html'), 'utf8')).match(HANGUL) ?? []) {
    chars.add(m)
  }
  return [...chars].sort().join('')
}

async function emit(label, srcRel, outName, text) {
  const buf = await readFile(path.join(ROOT, srcRel))
  const out = await subsetFont(buf, text, { targetFormat: 'woff2' })
  await writeFile(path.join(OUT_DIR, outName), out)
  const pct = ((1 - out.length / buf.length) * 100).toFixed(0)
  console.log(
    `  ${label.padEnd(28)} ${String(Math.round(buf.length / 1024)).padStart(4)}KB → ` +
      `${String(Math.round(out.length / 1024)).padStart(3)}KB  (-${pct}%)  ${outName}`,
  )
  return out.length
}

const hangul = await collectHangul()
await mkdir(OUT_DIR, { recursive: true })

console.log(`\n소스에서 추출한 한글: ${hangul.length}자\n`)

const krText = LATIN + DOMAIN + hangul
const latinText = LATIN + DOMAIN

const sizes = await Promise.all([
  emit('Plex Sans KR Regular', `${KR_SRC}/IBMPlexSansKR-Regular.woff2`, 'plex-kr-400.woff2', krText),
  emit('Plex Sans KR SemiBold', `${KR_SRC}/IBMPlexSansKR-SemiBold.woff2`, 'plex-kr-600.woff2', krText),
  emit('Plex Mono Regular', `${MONO_SRC}/IBMPlexMono-Regular.woff2`, 'plex-mono-400.woff2', latinText),
  emit('Plex Mono SemiBold', `${MONO_SRC}/IBMPlexMono-SemiBold.woff2`, 'plex-mono-600.woff2', latinText),
])

const total = sizes.reduce((a, b) => a + b, 0)
console.log(`\n합계 ${Math.round(total / 1024)}KB — 오프라인 빌드에서 base64로 인라인되면 약 ${Math.round((total * 4) / 3 / 1024)}KB\n`)
