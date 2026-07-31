
interface Props {
  disabled: boolean
  onExportCsv: () => void
  onExportExcel: () => void
  onPrint: () => void
}

export function ExportButton({ disabled, onExportCsv, onExportExcel, onPrint }: Props) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-app-muted text-xs hidden sm:inline">내보내기:</span>
      <button
        className="btn px-4 py-2 text-xs"
        onClick={onExportCsv}
        disabled={disabled}
        style={disabled ? { opacity: 0.35, cursor: 'not-allowed' } : undefined}
        aria-label="CSV로 내보내기"
      >
        CSV
      </button>
      <button
        className="btn px-4 py-2 text-xs"
        onClick={onExportExcel}
        disabled={disabled}
        style={disabled ? { opacity: 0.35, cursor: 'not-allowed' } : undefined}
        aria-label="Excel로 내보내기"
      >
        Excel
      </button>
      {/* 브라우저 인쇄 대화상자가 'PDF로 저장'과 프린터 출력을 모두 제공한다 */}
      <button
        className="btn px-4 py-2 text-xs"
        onClick={onPrint}
        disabled={disabled}
        style={disabled ? { opacity: 0.35, cursor: 'not-allowed' } : undefined}
        aria-label="PDF 저장 또는 인쇄"
        title="PDF로 저장하거나 프린터로 출력합니다"
      >
        PDF·인쇄
      </button>
    </div>
  )
}
