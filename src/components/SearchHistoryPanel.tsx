import { useState } from 'react'
import type { SearchHistoryEntry } from '../types'

interface Props {
  entries: SearchHistoryEntry[]
  onSelect: (entry: SearchHistoryEntry) => void
  onDelete: (id: string) => void
  onClearAll: () => void
}

function formatDate(iso: string): string {
  // ISO → "MM-DD HH:mm" (local), defensive against bad strings.
  // Same format as SavedAnalysisPanel so both sidebar lists read alike.
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/**
 * Search-history panel (sidebar): compounds calculated in the past, newest
 * first. Selecting one re-fills the compound input — instrument settings are
 * left alone (see lib/search-history.ts). For full-state snapshots use
 * SavedAnalysisPanel instead.
 */
export function SearchHistoryPanel({ entries, onSelect, onDelete, onClearAll }: Props) {
  const [clearConfirmVisible, setClearConfirmVisible] = useState(false)

  return (
    <section className="panel p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col leading-tight">
          <h2 className="text-app-strong text-sm font-semibold">검색 이력</h2>
          <span className="text-app-faint text-xs">
            계산한 물질이 자동으로 기록됩니다
          </span>
        </div>
        <button
          type="button"
          className="btn px-3 py-1.5 text-xs whitespace-nowrap"
          onClick={() => setClearConfirmVisible(true)}
          disabled={entries.length === 0}
          style={entries.length === 0 ? { opacity: 0.4, cursor: 'not-allowed' } : undefined}
        >
          전체 삭제
        </button>
      </div>

      {clearConfirmVisible && (
        <div className="flex items-center justify-between rounded-lg border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-sm">
          <span className="text-app-strong">검색 이력을 전체 삭제하시겠습니까?</span>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn px-3 py-1 text-xs"
              onClick={() => setClearConfirmVisible(false)}
            >
              취소
            </button>
            <button
              type="button"
              className="btn px-3 py-1 text-xs text-red-400"
              onClick={() => {
                onClearAll()
                setClearConfirmVisible(false)
              }}
            >
              전체 삭제
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2 border-t border-app pt-3">
        {entries.length === 0 ? (
          <p className="text-app-faint text-xs">검색 이력이 없습니다.</p>
        ) : (
          entries.map((e) => (
            <div key={e.id} className="flex items-center gap-2">
              <button
                type="button"
                className="flex flex-col min-w-0 text-left flex-1"
                onClick={() => onSelect(e)}
                title="이 물질 다시 불러오기"
              >
                <span className="text-app text-sm font-medium truncate w-full">
                  {e.compoundName || e.formula}
                </span>
                <span className="text-app-faint text-xs font-mono truncate w-full">
                  {e.formula} · {formatDate(e.searchedAt)}
                </span>
              </button>
              <button
                type="button"
                className="btn px-2 py-1 text-xs flex-shrink-0"
                onClick={() => onDelete(e.id)}
                aria-label={`이력 삭제: ${e.compoundName || e.formula}`}
                title="이 기록 삭제"
              >
                ✕
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  )
}
