import type { Recommendation, IsotopeDetail, Severity } from '../types'

/**
 * 질량축 스파인 — 이 앱의 논지를 그림으로.
 *
 * engine/recommend.ts의 explainRecommendation()은 추천 이유를 한국어 문장으로 말한다:
 *   "간섭 없는 질량이 3개 있으며, 그중 존재비가 가장 높은 m/z 178을 선정했습니다."
 * 스파인은 그 문장을 말하는 대신 보여준다 — 축 위로 존재비 막대, 축 아래로 간섭.
 * 178이 왜 추천인지가 한눈에 읽힌다: 제일 높고, 아래에 아무것도 없다.
 *
 * 엔진 데이터를 그대로 쓴다. 계산하지 않는다.
 *
 * SVG가 아니라 HTML/CSS인 이유: SVG viewBox는 글자까지 같이 확대/축소해서
 * 호버 카드에선 깨알같고 모달에선 거대해진다. 절대 위치로 두면 질량은 실척으로
 * 찍히면서 글자는 어느 폭에서든 지정한 px 그대로다. 게다가 진짜 <button>을 쓸 수 있다.
 */

interface Props {
  recommendation: Recommendation
  /** full: 상세 팝업의 주역 (라벨·클릭 가능). compact: 표 호버 프리뷰. */
  variant?: 'full' | 'compact'
  /** full에서만 — 현재 선택된 질량 (기본값은 추천 질량) */
  selectedMass?: number
  onSelectMass?: (mass: number) => void
  /** 결과가 처음 들어올 때만 그려지는 등장 모션 */
  animate?: boolean
}

/** 심각도별 마크 색 — 기존 심각도 팔레트의 전경색을 그대로 쓴다 (의미 일관성). */
const SEV_COLOR: Record<Severity, string> = {
  high: 'var(--sev-high-fg)',
  medium: 'var(--sev-medium-fg)',
  low: 'var(--sev-low-fg)',
}

const SEV_RANK: Record<Severity, number> = { low: 0, medium: 1, high: 2 }

/** 한 질량에 걸린 간섭 중 가장 심한 것. 마크 색을 정한다. */
function worstSeverity(iso: IsotopeDetail): Severity | null {
  if (iso.interferences.length === 0) return null
  return iso.interferences.reduce<Severity>(
    (worst, i) => (SEV_RANK[i.severity] > SEV_RANK[worst] ? i.severity : worst),
    'low',
  )
}

export function MassSpine({
  recommendation,
  variant = 'full',
  selectedMass,
  onSelectMass,
  animate = false,
}: Props) {
  const { isotopes, recommendedMass, elementSymbol } = recommendation
  if (isotopes.length === 0) return null

  const full = variant === 'full'
  const active = selectedMass ?? recommendedMass

  const masses = isotopes.map((i) => i.massNumber)
  const lo = Math.min(...masses) - 0.5
  const hi = Math.max(...masses) + 0.5
  const span = hi - lo

  // 실척 위치. 동위원소가 하나뿐이면 가운데.
  const posOf = (m: number) => (span <= 0 ? 50 : ((m - lo) / span) * 100)

  const BAR_MAX = full ? 64 : 30 // px — 가장 높은 동위원소의 막대 높이
  const MARK_LEN = full ? 14 : 7 // px — 간섭 마크 길이 (고정)

  // 100%가 아니라 이 원소의 최대 존재비로 정규화한다.
  // 다동위원소 원소는 100%에 닿는 일이 없다 — Ge는 최대가 36.5%다. 100% 기준으로
  // 그리면 차트가 아래 1/3만 쓰고 막대가 전부 뭉툭한 그루터기가 된다.
  // 여기서 비교해야 하는 건 "이 원소의 동위원소끼리"이고, 엔진도 정확히 그걸로
  // 고른다("간섭 없는 질량 중 존재비가 가장 높은"). 절대 눈금은 표시하지 않으며
  // 실제 %는 바로 아래 동위원소 목록에 그대로 있다.
  const maxAbundance = Math.max(...isotopes.map((i) => i.abundance), 1)

  // 막대 + 축(1) + 마크 + 라벨 — 히트영역을 이만큼 끌어올려 스파인 전체를 덮는다.
  const SPINE_H = BAR_MAX + 1 + MARK_LEN + (full ? 15 : 0)

  return (
    <div
      className="w-full select-none"
      role="img"
      aria-label={
        `${elementSymbol} 질량축. 동위원소 ${isotopes.length}개, 추천 m/z ${recommendedMass}. ` +
        isotopes
          .map(
            (i) =>
              `m/z ${i.massNumber} 존재비 ${i.abundance.toFixed(1)}퍼센트 간섭 ${i.interferences.length}건`,
          )
          .join(', ')
      }
    >
      {/* 존재비 막대 (축 위) */}
      <div className="relative" style={{ height: BAR_MAX }}>
        {/* 추천 질량 커서.
            추천이 항상 제일 높은 막대인 건 아니다 — Hf는 174(존재비 0.16%)가 추천이다.
            유일하게 간섭이 없어서다. 그 막대는 2px라 argon으로 칠해도 안 보인다.
            그래서 막대 높이와 무관한 세로 커서로 위치를 찍는다. 계측기 스펙트럼의 커서선. */}
        <div
          className="absolute bottom-0"
          style={{
            left: `${posOf(recommendedMass)}%`,
            transform: 'translateX(-50%)',
            width: 1,
            height: '100%',
            background: 'var(--spine-pick)',
            opacity: 0.28,
          }}
        />
        {isotopes.map((iso, idx) => {
          const isActive = iso.massNumber === active
          const isPick = iso.massNumber === recommendedMass
          // 원소 내 최대치 대비 선형 비례. 미량 동위원소도 존재는 보이도록 최소 2px.
          const h = Math.max((iso.abundance / maxAbundance) * BAR_MAX, 2)
          return (
            // 부모 = 위치(translateX). 자식 = 모션(scaleY). 둘을 겹치면 transform이 충돌한다.
            <div
              key={iso.massNumber}
              className="absolute bottom-0"
              style={{
                left: `${posOf(iso.massNumber)}%`,
                transform: 'translateX(-50%)',
                width: full ? 9 : 5,
                height: h,
              }}
            >
              <div
                className={animate ? 'spine-grow-up' : ''}
                style={{
                  width: '100%',
                  height: '100%',
                  background: isPick ? 'var(--spine-pick)' : 'var(--spine-bar)',
                  opacity: isActive || isPick ? 1 : 0.5,
                  animationDelay: animate ? `${140 + idx * 45}ms` : undefined,
                }}
              />
            </div>
          )
        })}
      </div>

      {/* 질량축 */}
      <div
        className={animate ? 'spine-axis-anim' : ''}
        style={{ height: 1, background: 'var(--spine-axis)' }}
      />

      {/* 간섭 마크 — 축에 바로 매달린다.
          길이는 의미를 담지 않는다(건수로 하면 3건 이상이 전부 최대라 다 똑같아진다).
          심각도는 색이 이미 말하고 있다. */}
      <div className="relative" style={{ height: MARK_LEN }}>
        {isotopes.map((iso, idx) => {
          const sev = worstSeverity(iso)
          if (!sev) return null
          return (
            <div
              key={iso.massNumber}
              className="absolute top-0"
              style={{
                left: `${posOf(iso.massNumber)}%`,
                transform: 'translateX(-50%)',
                width: full ? 3 : 2,
                height: MARK_LEN,
              }}
            >
              <div
                className={animate ? 'spine-grow-down' : ''}
                style={{
                  width: '100%',
                  height: '100%',
                  background: SEV_COLOR[sev],
                  opacity: iso.massNumber === active ? 1 : 0.55,
                  animationDelay: animate ? `${220 + idx * 45}ms` : undefined,
                }}
              />
            </div>
          )
        })}
      </div>

      {/* 질량 라벨 — 마크 아래. 축과 마크 사이에 끼우면 마크가 축에서 떨어져 보인다. */}
      <div className="relative" style={{ height: full ? 15 : 0 }}>
        {full &&
          isotopes.map((iso) => {
            const isActive = iso.massNumber === active
            const isPick = iso.massNumber === recommendedMass
            return (
              <span
                key={iso.massNumber}
                className="readout absolute"
                style={{
                  left: `${posOf(iso.massNumber)}%`,
                  transform: 'translateX(-50%)',
                  top: 2,
                  fontSize: 10,
                  fontWeight: isActive || isPick ? 600 : 400,
                  color: isPick
                    ? 'var(--spine-pick)'
                    : isActive
                      ? 'var(--ink-900)'
                      : 'var(--ink-400)',
                }}
              >
                {iso.massNumber}
              </span>
            )
          })}
      </div>

      {/* full: 클릭 히트영역 — 막대가 얇아서 별도 레이어로 둔다.
          위로 끌어올려 스파인 전체(막대+축+마크+라벨)를 덮는다.
          표 호버 프리뷰(compact)에는 상호작용이 없다. */}
      {full && onSelectMass && (
        <div className="relative" style={{ marginTop: -SPINE_H, height: SPINE_H }}>
          {isotopes.map((iso) => (
            <button
              key={iso.massNumber}
              type="button"
              onClick={() => onSelectMass(iso.massNumber)}
              aria-label={`m/z ${iso.massNumber} 선택 — 존재비 ${iso.abundance.toFixed(2)}%, 간섭 ${iso.interferences.length}건`}
              aria-pressed={iso.massNumber === active}
              className="absolute top-0 h-full"
              style={{
                left: `${posOf(iso.massNumber)}%`,
                transform: 'translateX(-50%)',
                width: `${Math.max(100 / (isotopes.length + 1), 7)}%`,
                minWidth: 18,
                background: 'transparent',
                cursor: 'pointer',
              }}
            />
          ))}
        </div>
      )}

      {/* 여기에 활성 질량의 간섭종 화학식을 나열했었지만 뺐다 —
          바로 아래 "m/z N 간섭종 (n)" 섹션이 같은 걸 더 자세히 보여준다.
          스파인의 일은 어느 질량이 깨끗한지 보여주는 것이고, 이름 대는 건 그 목록의 일이다. */}
    </div>
  )
}
