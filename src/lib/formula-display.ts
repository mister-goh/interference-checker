/**
 * src/lib/formula-display.ts
 *
 * Splits a composition string (e.g. "⁴⁰Ar¹⁶O¹H⁺") into runs so the UI can
 * render mass numbers and charges as real <sup>/<sub> elements.
 *
 * Why not just print the Unicode superscripts:
 *   Measured in the app at the 11px table size, a Unicode superscript glyph
 *   (¹) is 4px tall against 8px for a normal digit — literally half, and not
 *   readable. Real <sup> with a CSS-controlled size uses the normal digit
 *   glyphs, so the size is ours to choose.
 *   It also fixes a second defect: IBM Plex has no U+207A(⁺)/U+207B(⁻) glyph,
 *   so those characters fell back to another font mid-word, breaking the
 *   baseline and stroke weight. Mapped back to ASCII '+'/'-' they render from
 *   Plex Mono like everything else.
 *
 * The engine and the curated data still produce Unicode superscripts — this is
 * a display-layer transform only, so exports (CSV/Excel) keep the compact
 * single-string form.
 */

export type FormulaRunKind = 'normal' | 'sup' | 'sub';

export interface FormulaRun {
  kind: FormulaRunKind;
  text: string;
}

/** Unicode superscript → ASCII. Mirrors SUP in engine/interference.ts, plus signs. */
const SUP_TO_ASCII: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
  '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-', '⁼': '=', '⁽': '(', '⁾': ')',
};

/** Unicode subscript → ASCII. Used for molecular counts (Ar₂, NH₃). */
const SUB_TO_ASCII: Record<string, string> = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
  '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
  '₊': '+', '₋': '-', '₌': '=', '₍': '(', '₎': ')',
};

function classify(ch: string): FormulaRunKind {
  if (ch in SUP_TO_ASCII) return 'sup';
  if (ch in SUB_TO_ASCII) return 'sub';
  return 'normal';
}

function toAscii(ch: string, kind: FormulaRunKind): string {
  if (kind === 'sup') return SUP_TO_ASCII[ch];
  if (kind === 'sub') return SUB_TO_ASCII[ch];
  return ch;
}

/**
 * Split a composition string into consecutive same-kind runs.
 * Every input character ends up in exactly one run — nothing is dropped.
 */
export function parseFormulaRuns(input: string): FormulaRun[] {
  const runs: FormulaRun[] = [];
  for (const ch of input) {
    const kind = classify(ch);
    const text = toAscii(ch, kind);
    const last = runs[runs.length - 1];
    if (last && last.kind === kind) {
      last.text += text;
    } else {
      runs.push({ kind, text });
    }
  }
  return runs;
}
