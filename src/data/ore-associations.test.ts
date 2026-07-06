/**
 * src/data/ore-associations.test.ts
 *
 * Integrity guards for the curated ore-origin (geochemical) association map.
 */

import { describe, it, expect } from 'vitest'
import { ELEMENTS } from './isotopes'
import { ORE_ASSOCIATIONS, getOreAssociations } from './ore-associations'

const SYMBOLS = new Set(ELEMENTS.map((e) => e.symbol))

describe('ORE_ASSOCIATIONS integrity', () => {
  it('every host and associated symbol exists in the dataset', () => {
    for (const [host, list] of Object.entries(ORE_ASSOCIATIONS)) {
      expect(SYMBOLS.has(host), `host ${host}`).toBe(true)
      for (const a of list) {
        expect(SYMBOLS.has(a.symbol), `${host} → ${a.symbol}`).toBe(true)
      }
    }
  })

  it('no element is its own ore association', () => {
    for (const [host, list] of Object.entries(ORE_ASSOCIATIONS)) {
      expect(list.some((a) => a.symbol === host), host).toBe(false)
    }
  })

  it('default impurity percentages are within (0, 100]', () => {
    for (const list of Object.values(ORE_ASSOCIATIONS)) {
      for (const a of list) {
        expect(a.defaultImpurityPct).toBeGreaterThan(0)
        expect(a.defaultImpurityPct).toBeLessThanOrEqual(100)
      }
    }
  })

  it('no duplicate associated symbol within a host entry', () => {
    for (const [host, list] of Object.entries(ORE_ASSOCIATIONS)) {
      const syms = list.map((a) => a.symbol)
      expect(new Set(syms).size, host).toBe(syms.length)
    }
  })

  it('zircon-hosted radioelements are present (Zr → Hf, U, Th)', () => {
    const zr = getOreAssociations('Zr').map((a) => a.symbol)
    expect(zr).toEqual(expect.arrayContaining(['Hf', 'U', 'Th']))
  })

  it('getOreAssociations returns [] for an element with no registered ore data', () => {
    expect(getOreAssociations('Cl')).toEqual([])
    expect(getOreAssociations('He')).toEqual([])
  })
})
