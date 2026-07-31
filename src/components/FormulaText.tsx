import { parseFormulaRuns } from '../lib/formula-display'

interface Props {
  /** Composition string with Unicode super/subscripts, e.g. "⁴⁰Ar¹⁶O¹H⁺". */
  children: string
  className?: string
}

/**
 * Renders a composition string with real <sup>/<sub> elements.
 *
 * Unicode superscripts measure 4px against a normal digit's 8px at the 11px
 * table size — half the height, and unreadable. Sizing is handled by the
 * `.formula` rules in index.css. See lib/formula-display.ts for the why.
 */
export function FormulaText({ children, className }: Props) {
  const runs = parseFormulaRuns(children)
  return (
    <span className={className ? `formula ${className}` : 'formula'}>
      {runs.map((run, i) => {
        if (run.kind === 'sup') return <sup key={i}>{run.text}</sup>
        if (run.kind === 'sub') return <sub key={i}>{run.text}</sub>
        return <span key={i}>{run.text}</span>
      })}
    </span>
  )
}
