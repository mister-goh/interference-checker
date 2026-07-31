import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
  functionalUpdate,
  type SortingState,
} from '@tanstack/react-table'
import type { Recommendation } from '../types'
import { StatusBadge } from './StatusBadge'
import { MassSpine } from './MassSpine'
import { FormulaText } from './FormulaText'
import {
  sortingFnElementSymbol,
  sortingFnElementName,
  sortingFnRecommendedMass,
} from '../lib/sorting'

interface Props {
  recommendations: Recommendation[]
  /** Unfiltered result count — distinguishes "no search yet" from "filtered to zero". */
  totalCount?: number
  selectedSymbol: string | null
  sorting: SortingState
  onSortingChange: (sorting: SortingState) => void
  onRowClick: (rec: Recommendation) => void
}

// Adapt simple (SortingState) => void prop to TanStack's OnChangeFn<SortingState>
// which passes an Updater<SortingState> (either a value or a value-producing fn).
function makeSortingChangeHandler(
  current: SortingState,
  handler: (s: SortingState) => void,
) {
  return (updater: Parameters<NonNullable<Parameters<typeof useReactTable>[0]['onSortingChange']>>[0]) => {
    handler(functionalUpdate(updater, current))
  }
}

const columnHelper = createColumnHelper<Recommendation>()

export function ResultsTable({
  recommendations,
  totalCount = 0,
  selectedSymbol,
  sorting,
  onSortingChange,
  onRowClick,
}: Props) {
  // Lightweight hover preview (follows the cursor; click opens the full modal)
  const [hover, setHover] = useState<{ rec: Recommendation; x: number; y: number } | null>(null)

  const columns = useMemo(
    () => [
      columnHelper.accessor('elementSymbol', {
        id: 'elementSymbol',
        header: '원소',
        // 원소 기호는 식별자다 — 액센트가 아니라 먹색.
        // (40행이 전부 argon이면 액센트가 액센트가 아니게 된다)
        cell: (info) => (
          <span className="font-mono font-semibold text-app-strong">
            {info.getValue()}
          </span>
        ),
        // Shared comparator — must match applySorting() in lib/sorting.ts exactly
        // so the export file order matches the on-screen sort order.
        sortingFn: sortingFnElementSymbol,
      }),
      columnHelper.accessor('elementName', {
        id: 'elementName',
        header: '원소명',
        cell: (info) => (
          <span className="table-dim">{info.getValue()}</span>
        ),
        sortingFn: sortingFnElementName,
      }),
      columnHelper.accessor('recommendedMass', {
        id: 'recommendedMass',
        header: '추천 질량 (m/z)',
        // 이 앱이 내놓는 답. 행에서 제일 무거워야 한다.
        // (색이 아니라 위계로 — 40행 전부를 액센트로 칠할 순 없다)
        cell: (info) => (
          <span className="readout text-base font-semibold text-app-strong">{info.getValue()}</span>
        ),
        // Shared comparator — must match applySorting() in lib/sorting.ts exactly.
        sortingFn: sortingFnRecommendedMass,
      }),
      columnHelper.accessor('abundance', {
        id: 'abundance',
        header: '존재비 (%)',
        cell: (info) => (
          <span className="table-dim">{info.getValue().toFixed(2)}</span>
        ),
        sortingFn: 'basic',
        enableSorting: false,
      }),
      columnHelper.accessor('status', {
        id: 'status',
        header: '판정',
        cell: (info) => <StatusBadge status={info.getValue()} />,
        enableSorting: false,
      }),
      columnHelper.accessor('recommendedMode', {
        id: 'recommendedMode',
        header: '권장 모드',
        cell: (info) => (
          <span className="table-dim text-xs font-mono">
            {info.getValue()}
            {/* 필요한 모드를 지금 기기가 갖고 있지 않다는 사실. 이 표시가 없으면
                "모드만 켜면 된다"는 조치 가능 신호가 표에서 사라진다. */}
            {!info.row.original.modeAvailable && (
              <span className="table-faint"> 미보유</span>
            )}
          </span>
        ),
        enableSorting: false,
      }),
      columnHelper.accessor('interferences', {
        id: 'interferences',
        header: '주요 간섭종',
        cell: (info) => {
          const list = info.getValue()
          // 매트릭스 원소는 「분석 불가」를 기기 설정 문제와 공유하므로, 표에서
          // 이유를 구분할 수 있는 자리가 여기뿐이다. 간섭 목록보다 이 사실이 먼저다.
          if (info.row.original.difficultReason === 'matrix') {
            return <span className="table-faint text-xs">매트릭스 주성분</span>
          }
          if (list.length === 0) {
            return <span className="table-faint text-xs">없음</span>
          }
          const shown = list.slice(0, 2)
          return (
            <span className="table-dim text-xs font-mono">
              {shown.map((i, n) => (
                <span key={n}>
                  {n > 0 && ', '}
                  <FormulaText>{i.composition}</FormulaText>
                </span>
              ))}
              {list.length > 2 && (
                <span className="table-faint"> +{list.length - 2}건</span>
              )}
            </span>
          )
        },
        enableSorting: false,
      }),
    ],
    [],
  )

  const table = useReactTable({
    data: recommendations,
    columns,
    state: { sorting },
    onSortingChange: makeSortingChangeHandler(sorting, onSortingChange),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    // Expose sorted row model so export can use the same order
    getRowId: (row) => row.elementSymbol,
  })

  if (recommendations.length === 0) {
    // Distinguish "no search yet" from "search ran but the filter hides everything".
    const filteredToZero = totalCount > 0
    return (
      <div className="panel p-8 flex flex-col items-center gap-3 text-center">
        <span className="text-4xl opacity-30">{filteredToZero ? '🔎' : '🔬'}</span>
        <p className="text-app-muted text-sm">
          {filteredToZero
            ? '현재 판정 필터에 해당하는 원소가 없습니다. 필터를 조정해 주세요.'
            : '화학식을 입력하고 계산을 누르면 전체 원소에 대한 간섭 분석 결과가 표시됩니다.'}
        </p>
      </div>
    )
  }

  return (
    <>
    {/* lg+에서 결과 표가 스크롤되지 않던 버그의 수정.
        <main>은 높이가 고정된 flex 열(lg:h-full lg:min-h-0)이고 이 패널은 그 자식이다.
        Flexbox 명세(§4.5): flex 아이템의 min-height:auto는 overflow가 visible이 아니면
        0으로 계산된다. 이 패널엔 overflow-hidden이 있으므로 min-height가 0이 되고,
        flex-shrink 기본값 1에 의해 main 높이에 맞게 찌그러진다. 그러면 70행짜리 표는
        넘치는 게 아니라 잘려나가고 → main은 넘칠 일이 없으니 스크롤바도 안 생긴다.

        그래서 세로 스크롤을 표 자신의 컨테이너가 맡게 한다. .data-table thead의
        position:sticky도 이걸 전제로 쓰인 것이다 — 지금까진 스크롤되는 조상이 없어
        헤더 고정이 동작하지 않았다.

        lg: 접두사만 쓴 이유는 그 미만(모바일/태블릿)에선 페이지 전체가 스크롤되는
        기존 동작을 그대로 두기 위해서다. */}
    <div className="panel overflow-hidden lg:flex lg:flex-col lg:flex-1 lg:min-h-0">
      <div className="overflow-auto lg:flex-1 lg:min-h-0">
        <table className="data-table" aria-label="동위원소 간섭 분석 결과">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort()
                  const sorted = header.column.getIsSorted()
                  return (
                    <th
                      key={header.id}
                      className={canSort ? 'sortable' : ''}
                      onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                      aria-sort={
                        sorted === 'asc'
                          ? 'ascending'
                          : sorted === 'desc'
                          ? 'descending'
                          : canSort
                          ? 'none'
                          : undefined
                      }
                    >
                      <span className="inline-flex items-center gap-1">
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                        {canSort && (
                          <span
                            className="table-faint text-xs"
                            aria-hidden="true"
                          >
                            {sorted === 'asc'
                              ? ' ▲'
                              : sorted === 'desc'
                              ? ' ▼'
                              : ' ⇅'}
                          </span>
                        )}
                      </span>
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => {
              const isSelected = row.original.elementSymbol === selectedSymbol
              return (
                <tr
                  key={row.id}
                  className={isSelected ? 'selected' : ''}
                  onClick={() => onRowClick(row.original)}
                  onMouseEnter={(e) => setHover({ rec: row.original, x: e.clientX, y: e.clientY })}
                  onMouseMove={(e) => setHover({ rec: row.original, x: e.clientX, y: e.clientY })}
                  onMouseLeave={() => setHover(null)}
                  aria-selected={isSelected}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="px-4 py-2 text-app-muted text-xs border-t border-app">
        {totalCount > recommendations.length
          ? `${recommendations.length}개 표시 (전체 ${totalCount}개 중) · `
          : `총 ${recommendations.length}개 원소 · `}
        행을 클릭하면 간섭 상세 정보를 볼 수 있습니다
      </div>
    </div>

    {hover && createPortal(
      <div
        className="panel px-3 py-2 text-xs pointer-events-none"
        style={{
          position: 'fixed',
          left: Math.min(hover.x + 14, window.innerWidth - 250),
          top: hover.y + 14,
          zIndex: 60,
          maxWidth: 236,
        }}
      >
        <div className="font-mono font-semibold text-accent-strong">
          {hover.rec.elementSymbol} · m/z {hover.rec.recommendedMass}
        </div>
        <div className="flex items-center gap-1.5 mt-1">
          <StatusBadge status={hover.rec.status} />
          <span className="font-mono text-app-muted">{hover.rec.recommendedMode}</span>
        </div>
        {/* 압축 스파인 — 표의 모든 행에 넣지 않는 이유는 MassSpine 옆 주석 참고.
            (30행 전부에 있으면 시그니처가 아니라 벽지가 된다) */}
        <div className="mt-2">
          <MassSpine recommendation={hover.rec} variant="compact" />
        </div>
        <div className="text-app-faint mt-1">
          간섭 {hover.rec.interferences.length}건 · 클릭 시 상세
        </div>
      </div>,
      document.body,
    )}
    </>
  )
}

// Export the table's sorted row model for use by SheetJS export
// (same comparator as screen — prevents order mismatch)
export type { SortingState }
