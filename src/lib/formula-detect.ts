/**
 * src/lib/formula-detect.ts
 *
 * Decide whether a typed string is a chemical formula (vs. a compound name).
 *
 * The engine parser (engine/formula-parser) treats any capitalized word as a
 * symbol, so "Iron" parses to { Iron: 1 }. To avoid mis-reading names as
 * formulas we additionally require every parsed symbol to be a real element.
 */

import { parseFormula } from '../engine/formula-parser';
import { ELEMENT_BY_SYMBOL } from '../data/isotopes';

/**
 * True only when `text` parses as a formula AND every symbol is a real element.
 * Whitespace (present in descriptive names) is rejected up front.
 */
export function looksLikeFormula(text: string): boolean {
  const t = text.trim();
  if (!t || /\s/.test(t)) return false;
  try {
    const composition = parseFormula(t);
    return Object.keys(composition).every((sym) => sym in ELEMENT_BY_SYMBOL);
  } catch {
    return false;
  }
}

/**
 * Assemble a formula string from an element→count map (manual builder).
 * Counts of 1 are written without a number (Hill-ish: `{Hf:1,Cl:4}` → "HfCl4").
 * Non-positive or non-finite counts are skipped; insertion order is preserved.
 */
export function composeFormula(counts: Record<string, number>): string {
  let out = '';
  for (const [sym, n] of Object.entries(counts)) {
    if (!Number.isFinite(n) || n < 1) continue;
    const k = Math.floor(n);
    out += k === 1 ? sym : `${sym}${k}`;
  }
  return out;
}
