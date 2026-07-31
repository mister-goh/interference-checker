/**
 * src/lib/search-history.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest'
import {
  loadSearchHistory,
  addSearchHistory,
  removeSearchHistory,
  clearSearchHistory,
  SEARCH_HISTORY_STORAGE_KEY,
  SEARCH_HISTORY_MAX_COUNT,
} from './search-history'
import { SEARCH_HISTORY_SCHEMA_VERSION } from '../types'
import type { SearchHistoryEntry } from '../types'

const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => {
      store[k] = v
    },
    removeItem: (k: string) => {
      delete store[k]
    },
    clear: () => {
      store = {}
    },
  }
})()

Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
  writable: true,
})

beforeEach(() => localStorageMock.clear())

function entry(formula: string, compoundName = ''): SearchHistoryEntry {
  return {
    schemaVersion: SEARCH_HISTORY_SCHEMA_VERSION,
    id: `id-${formula}`,
    formula,
    compoundName,
    searchedAt: '2026-01-01T00:00:00.000Z',
  }
}

describe('search history — load', () => {
  it('returns [] when key is missing', () => {
    expect(loadSearchHistory()).toEqual([])
  })

  it('round-trips entries written by addSearchHistory', () => {
    addSearchHistory([], 'HfCl4', '염화하프늄')
    const loaded = loadSearchHistory()
    expect(loaded).toHaveLength(1)
    expect(loaded[0].formula).toBe('HfCl4')
    expect(loaded[0].compoundName).toBe('염화하프늄')
  })

  it('returns [] on malformed JSON', () => {
    localStorageMock.setItem(SEARCH_HISTORY_STORAGE_KEY, '{bad')
    expect(loadSearchHistory()).toEqual([])
  })

  it('returns [] when stored value is not an array', () => {
    localStorageMock.setItem(SEARCH_HISTORY_STORAGE_KEY, JSON.stringify({ a: 1 }))
    expect(loadSearchHistory()).toEqual([])
  })

  it('drops entries whose schemaVersion does not match', () => {
    const stale = { ...entry('NaCl'), schemaVersion: 99 }
    localStorageMock.setItem(
      SEARCH_HISTORY_STORAGE_KEY,
      JSON.stringify([stale, entry('KCl')]),
    )
    const loaded = loadSearchHistory()
    expect(loaded.map((e) => e.formula)).toEqual(['KCl'])
  })

  it('drops entries missing required fields', () => {
    const broken = { schemaVersion: SEARCH_HISTORY_SCHEMA_VERSION, id: 'x' }
    localStorageMock.setItem(
      SEARCH_HISTORY_STORAGE_KEY,
      JSON.stringify([broken, entry('KCl')]),
    )
    expect(loadSearchHistory().map((e) => e.formula)).toEqual(['KCl'])
  })
})

describe('search history — add', () => {
  it('prepends so the newest search is first', () => {
    let list = addSearchHistory([], 'NaCl')
    list = addSearchHistory(list, 'KCl')
    expect(list.map((e) => e.formula)).toEqual(['KCl', 'NaCl'])
  })

  it('moves a re-searched compound to the top instead of duplicating', () => {
    let list = addSearchHistory([], 'NaCl')
    list = addSearchHistory(list, 'KCl')
    list = addSearchHistory(list, 'NaCl')
    expect(list.map((e) => e.formula)).toEqual(['NaCl', 'KCl'])
    expect(list).toHaveLength(2)
  })

  it('treats formulas as case-sensitive — Co (cobalt) ≠ CO (carbon monoxide)', () => {
    let list = addSearchHistory([], 'Co')
    list = addSearchHistory(list, 'CO')
    expect(list).toHaveLength(2)
    expect(list.map((e) => e.formula)).toEqual(['CO', 'Co'])
  })

  it('trims surrounding whitespace on the formula', () => {
    const list = addSearchHistory([], '  NaCl  ')
    expect(list[0].formula).toBe('NaCl')
  })

  it('ignores an empty or whitespace-only formula', () => {
    expect(addSearchHistory([], '')).toEqual([])
    expect(addSearchHistory([], '   ')).toEqual([])
  })

  it('keeps the newest entry when the compound name changes', () => {
    let list = addSearchHistory([], 'NaCl', '소금')
    list = addSearchHistory(list, 'NaCl', '염화나트륨')
    expect(list).toHaveLength(1)
    expect(list[0].compoundName).toBe('염화나트륨')
  })

  it('enforces the maximum entry count, dropping the oldest', () => {
    let list: SearchHistoryEntry[] = []
    for (let i = 0; i < SEARCH_HISTORY_MAX_COUNT + 10; i++) {
      list = addSearchHistory(list, `E${i}`)
    }
    expect(list).toHaveLength(SEARCH_HISTORY_MAX_COUNT)
    // Newest first; the oldest (E0) must have been dropped.
    expect(list[0].formula).toBe(`E${SEARCH_HISTORY_MAX_COUNT + 9}`)
    expect(list.some((e) => e.formula === 'E0')).toBe(false)
  })

  it('persists across a reload', () => {
    addSearchHistory([], 'HfCl4', '염화하프늄')
    expect(loadSearchHistory().map((e) => e.formula)).toEqual(['HfCl4'])
  })
})

describe('search history — delete', () => {
  it('removes a single entry by id and persists the result', () => {
    let list = addSearchHistory([], 'NaCl')
    list = addSearchHistory(list, 'KCl')
    const target = list.find((e) => e.formula === 'NaCl')!
    const after = removeSearchHistory(list, target.id)
    expect(after.map((e) => e.formula)).toEqual(['KCl'])
    expect(loadSearchHistory().map((e) => e.formula)).toEqual(['KCl'])
  })

  it('leaves the list untouched for an unknown id', () => {
    const list = addSearchHistory([], 'NaCl')
    expect(removeSearchHistory(list, 'nope')).toHaveLength(1)
  })

  it('clears every entry and empties storage', () => {
    let list = addSearchHistory([], 'NaCl')
    list = addSearchHistory(list, 'KCl')
    expect(clearSearchHistory()).toEqual([])
    expect(loadSearchHistory()).toEqual([])
  })
})
