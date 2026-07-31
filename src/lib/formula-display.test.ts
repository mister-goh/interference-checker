/**
 * src/lib/formula-display.test.ts
 */

import { describe, it, expect } from 'vitest'
import { parseFormulaRuns } from './formula-display'

describe('formula display — run splitting', () => {
  it('splits a mass number from its element symbol', () => {
    expect(parseFormulaRuns('¹⁵N')).toEqual([
      { kind: 'sup', text: '15' },
      { kind: 'normal', text: 'N' },
    ])
  })

  it('keeps consecutive superscript digits in one run', () => {
    expect(parseFormulaRuns('⁴⁰Ar')).toEqual([
      { kind: 'sup', text: '40' },
      { kind: 'normal', text: 'Ar' },
    ])
  })

  it('handles subscripts and the ion charge', () => {
    expect(parseFormulaRuns('⁴⁰Ar₂⁺')).toEqual([
      { kind: 'sup', text: '40' },
      { kind: 'normal', text: 'Ar' },
      { kind: 'sub', text: '2' },
      { kind: 'sup', text: '+' },
    ])
  })

  it('handles a multi-species polyatomic', () => {
    expect(parseFormulaRuns('⁴⁰Ar¹⁶O¹H⁺')).toEqual([
      { kind: 'sup', text: '40' },
      { kind: 'normal', text: 'Ar' },
      { kind: 'sup', text: '16' },
      { kind: 'normal', text: 'O' },
      { kind: 'sup', text: '1' },
      { kind: 'normal', text: 'H' },
      { kind: 'sup', text: '+' },
    ])
  })

  it('maps the negative charge too', () => {
    expect(parseFormulaRuns('⁻')).toEqual([{ kind: 'sup', text: '-' }])
  })

  it('does not split a superscript run at a sign boundary', () => {
    // ⁵⁶ then ⁺ are both superscript — one run, not two.
    expect(parseFormulaRuns('Fe⁵⁶⁺')).toEqual([
      { kind: 'normal', text: 'Fe' },
      { kind: 'sup', text: '56+' },
    ])
  })

  it('passes plain text through untouched', () => {
    expect(parseFormulaRuns('없음')).toEqual([{ kind: 'normal', text: '없음' }])
    expect(parseFormulaRuns('HfCl4')).toEqual([{ kind: 'normal', text: 'HfCl4' }])
  })

  it('returns an empty array for an empty string', () => {
    expect(parseFormulaRuns('')).toEqual([])
  })

  it('reassembles to the original when runs are concatenated back', () => {
    // Guards against dropping characters: every input char must survive.
    const input = '⁴⁰Ar₂¹⁶O⁺'
    const totalChars = parseFormulaRuns(input).reduce((n, r) => n + r.text.length, 0)
    expect(totalChars).toBe([...input].length)
  })
})
