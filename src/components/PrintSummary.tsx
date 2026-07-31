import { useEffect, useState } from 'react'
import type {
  MatrixState,
  InstrumentCapabilities,
  RecommendationStatus,
} from '../types'
import { STATUS_LABELS } from './StatusBadge'
import { STATUS_ORDER } from '../lib/filtering'

interface Props {
  compoundName: string
  formula: string
  matrix: MatrixState
  caps: InstrumentCapabilities
  congenerEnabled: boolean
  oreEnabled: boolean
  activeStatuses: Set<RecommendationStatus>
  shownCount: number
  totalCount: number
}

function formatStamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="print-summary-row">
      <span className="print-summary-label">{label}</span>
      <span className="print-summary-value">{value}</span>
    </div>
  )
}

/**
 * Analysis-conditions header shown ONLY on paper/PDF (`.print-only`).
 *
 * The printed table alone can't say which conditions produced it, so anything
 * that changes the result — matrix, instrument modes, impurity reflection — is
 * restated here, along with the filter that decides which rows are visible.
 */
export function PrintSummary({
  compoundName,
  formula,
  matrix,
  caps,
  congenerEnabled,
  oreEnabled,
  activeStatuses,
  shownCount,
  totalCount,
}: Props) {
  // Stamp the moment printing starts, not the last React render — `beforeprint`
  // also covers Ctrl+P, which never goes through our button.
  const [printedAt, setPrintedAt] = useState(() => formatStamp(new Date()))
  useEffect(() => {
    const stamp = () => setPrintedAt(formatStamp(new Date()))
    window.addEventListener('beforeprint', stamp)
    return () => window.removeEventListener('beforeprint', stamp)
  }, [])

  // Ar is the plasma background and always present; the rest are user toggles.
  const matrixOn = ['Ar', ...(['H', 'N', 'O', 'C', 'Cl'] as const).filter((k) => matrix[k])]

  const drcOn = (['NH3', 'O2', 'H2'] as const).filter((g) => caps.DRC[g])
  const drcLabel: Record<(typeof drcOn)[number], string> = {
    NH3: 'DRC(NH₃)',
    O2: 'DRC(O₂)',
    H2: 'DRC(H₂)',
  }
  const modesOn = [...(caps.KED ? ['KED(He)'] : []), ...drcOn.map((g) => drcLabel[g])]

  const impurity = [
    ...(congenerEnabled ? ['동족 원소'] : []),
    ...(oreEnabled ? ['광석 수반'] : []),
  ]

  const statusesOn = STATUS_ORDER.filter((s) => activeStatuses.has(s)).map(
    (s) => STATUS_LABELS[s],
  )
  const allStatuses = statusesOn.length === STATUS_ORDER.length

  return (
    <section className="print-only print-summary">
      <h1 className="print-summary-title">간섭 분석 결과</h1>

      <div className="print-summary-grid">
        <Row label="물질" value={compoundName || '(이름 없음)'} />
        <Row label="화학식" value={formula || '—'} />
        <Row label="배경 매트릭스" value={matrixOn.join(', ')} />
        <Row label="측정 모드" value={modesOn.length ? modesOn.join(', ') : '없음 (standard only)'} />
        <Row label="불순물 반영" value={impurity.length ? impurity.join(', ') : '반영 안 함'} />
        <Row
          label="표시 범위"
          value={
            allStatuses
              ? `전체 ${totalCount}건`
              : `${statusesOn.join(', ')} — ${totalCount}건 중 ${shownCount}건`
          }
        />
        <Row label="출력 일시" value={printedAt} />
      </div>
    </section>
  )
}
