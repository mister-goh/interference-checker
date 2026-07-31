
export function DisclaimerBar() {
  return (
    <div
      className="panel flex items-center justify-center gap-2 px-4 py-2 text-xs text-center text-app-muted"
      role="note"
      aria-label="면책 문구"
    >
      <span aria-hidden="true">⚠</span>
      <span>
        단위분해능(1 amu) 스크리닝 결과입니다. 실제 측정 전 반드시 장비에서 확인하세요.
      </span>
    </div>
  )
}
