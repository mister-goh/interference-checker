import type { Theme } from '../lib/theme'

interface Props {
  theme: Theme
  onToggleTheme: () => void
}

export function AppHeader({ theme, onToggleTheme }: Props) {
  const isDark = theme === 'dark'
  return (
    <header className="panel px-6 py-4 flex items-center justify-between sticky top-0 z-40">
      <div className="flex items-center gap-3">
        {/* 예전엔 sky 값을 인라인으로 박은 둥근 타일이었다. 라이트 테마에서 반응하지
            않는 버그이기도 했고, 틴트 박스는 이 언어에 없다. 글리프만 남긴다 —
            아르곤 색을 원자에 주는 게 이 도구의 액센트가 뭔지 말해준다. */}
        <span className="text-2xl leading-none text-accent" aria-hidden="true">
          ⚛
        </span>
        <div>
          <h1 className="display text-xl leading-tight">Interference Checker</h1>
          <p className="text-app-muted text-xs">ICP-MS 동위원소 간섭 분석</p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* 장비 사양 — 이 도구가 무엇을 전제하는지. 계측기 판독창 레지스터로. */}
        <div className="hidden sm:flex items-center gap-2 readout text-app-muted text-xs">
          <span>단위분해능 1 amu</span>
          <span className="text-app-faintest">·</span>
          <span>쿼드러폴 전용</span>
        </div>

        {/* Theme toggle (light ⇄ dark) */}
        <button
          className="btn w-9 h-9 flex items-center justify-center text-base"
          onClick={onToggleTheme}
          role="switch"
          aria-checked={isDark}
          aria-label={isDark ? '라이트 모드로 전환' : '다크 모드로 전환'}
          title={isDark ? '라이트 모드로 전환' : '다크 모드로 전환'}
        >
          {isDark ? '☀' : '☾'}
        </button>
      </div>
    </header>
  )
}
