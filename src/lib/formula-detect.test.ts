/**
 * src/lib/formula-detect.test.ts
 */

import { describe, it, expect } from 'vitest';
import { looksLikeFormula, composeFormula } from './formula-detect';

describe('looksLikeFormula', () => {
  it('accepts real formulas', () => {
    expect(looksLikeFormula('La(CH3)3')).toBe(true);
    expect(looksLikeFormula('HfCl4')).toBe(true);
    expect(looksLikeFormula('SiH(N(CH3)2)3')).toBe(true);
    expect(looksLikeFormula('Fe2(SO4)3')).toBe(true);
    expect(looksLikeFormula('La')).toBe(true); // single real element
  });

  it('rejects names that the bare parser would mis-read as a single symbol', () => {
    expect(looksLikeFormula('Iron')).toBe(false); // { Iron } — not a real element
    expect(looksLikeFormula('Tin')).toBe(false);
    expect(looksLikeFormula('CpHf')).toBe(false); // Cp is not an element
  });

  it('rejects descriptive names with whitespace', () => {
    expect(looksLikeFormula('Cyclopentadienyl trisdimethylamino hafnium')).toBe(false);
    expect(looksLikeFormula('hafnium tetrachloride')).toBe(false);
  });

  it('rejects blank/garbage', () => {
    expect(looksLikeFormula('')).toBe(false);
    expect(looksLikeFormula('   ')).toBe(false);
    expect(looksLikeFormula('123')).toBe(false);
    expect(looksLikeFormula('!!')).toBe(false);
  });

  it('accepts hydrates and charged species', () => {
    expect(looksLikeFormula('CuSO4·5H2O')).toBe(true);
    expect(looksLikeFormula('Fe³⁺')).toBe(true);
  });

  it('rejects CAS numbers (handled by a separate route)', () => {
    expect(looksLikeFormula('7440-23-5')).toBe(false);
  });
});

describe('composeFormula', () => {
  it('omits the count when it is 1 (Hill-ish)', () => {
    expect(composeFormula({ Hf: 1, Cl: 4 })).toBe('HfCl4');
    expect(composeFormula({ Hf: 1, La: 1 })).toBe('HfLa');
    expect(composeFormula({ Si: 1, H: 4 })).toBe('SiH4');
  });

  it('preserves insertion order', () => {
    expect(composeFormula({ Cl: 4, Hf: 1 })).toBe('Cl4Hf');
  });

  it('floors fractional counts and writes multi-digit counts', () => {
    expect(composeFormula({ C: 2, H: 6 })).toBe('C2H6');
    expect(composeFormula({ H: 10 })).toBe('H10');
    expect(composeFormula({ Fe: 2.9 })).toBe('Fe2');
  });

  it('skips non-positive / non-finite counts', () => {
    expect(composeFormula({ Hf: 1, X: 0, Y: -3 })).toBe('Hf');
    expect(composeFormula({ Hf: 1, Z: NaN })).toBe('Hf');
    expect(composeFormula({})).toBe('');
  });

  it('round-trips through the formula detector', () => {
    expect(looksLikeFormula(composeFormula({ Hf: 1, Cl: 4 }))).toBe(true);
  });
});
