/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    // ── 서체 ──
    // `font-mono`는 이미 33곳에서 쓰이고 있다 (m/z, 존재비, 화학식, CAS).
    // 여기를 Plex Mono로 연결하면 그 33곳이 컴포넌트 수정 없이 전부 바뀐다.
    // 한글이 없는 Mono로 렌더되는 자리를 위해 스택 두 번째에 Plex KR를 둔다.
    fontFamily: {
      sans: ["'Plex KR'", "'Malgun Gothic'", "'Apple SD Gothic Neo'", 'system-ui', 'sans-serif'],
      mono: ["'Plex Mono'", "'Plex KR'", 'ui-monospace', 'SFMono-Regular', 'monospace'],
    },

    // ── 타입 스케일 ──
    // Tailwind 기본 스케일(16px 바닥, 12/14/16/18/20…)은 이 앱엔 헐겁다.
    // 계측기 UI의 밀도에 맞춰 11/12/13/14/16/20/26으로 다시 잡는다.
    // 루트 font-size는 16px 그대로 둬서 rem 기반 간격(gap-4, px-4…)은 건드리지 않는다.
    fontSize: {
      xs: ['0.6875rem', { lineHeight: '1.35' }],  // 11 — 뱃지, 심각도, 캡션
      sm: ['0.75rem', { lineHeight: '1.45' }],    // 12 — 보조 텍스트, 표 헤더
      base: ['0.8125rem', { lineHeight: '1.5' }], // 13 — 본문 기본
      lg: ['0.875rem', { lineHeight: '1.45' }],   // 14 — 섹션 제목
      xl: ['1rem', { lineHeight: '1.35' }],       // 16
      '2xl': ['1.25rem', { lineHeight: '1.2' }],  // 20 — m/z 페이로드
      '3xl': ['1.625rem', { lineHeight: '1.1' }], // 26 — 앱 제목, 원소 기호
      '4xl': ['2.25rem', { lineHeight: '1' }],    // 36 — 빈 상태 글리프
    },

    extend: {
      // 크롬 색을 유틸리티로도 쓸 수 있게 연결.
      // 의미색(판정·심각도·주기율표)은 여기 넣지 않는다 — 전용 클래스가 소유한다.
      colors: {
        chassis: 'var(--chassis)',
        field: 'var(--field)',
        'field-sunk': 'var(--field-sunk)',
        rule: 'var(--rule)',
        'rule-strong': 'var(--rule-strong)',
        ink: {
          900: 'var(--ink-900)',
          700: 'var(--ink-700)',
          500: 'var(--ink-500)',
          400: 'var(--ink-400)',
          300: 'var(--ink-300)',
        },
        argon: {
          DEFAULT: 'var(--argon)',
          deep: 'var(--argon-deep)',
          wash: 'var(--argon-wash)',
        },
      },

      // 2px = 가공된 것. 웹 카드(0.75/1rem)가 아니라 계측기 패널.
      borderRadius: {
        DEFAULT: '2px',
        sm: '1px',
        md: '2px',
        lg: '2px',
        xl: '2px',
        '2xl': '2px',
      },
    },
  },
  plugins: [],
}
