/**
 * src/lib/search-history.ts
 *
 * localStorage persistence for the automatic search history.
 * Mirrors lib/favorites.ts — versioned key, schema guard, dedup, best-effort
 * persistence.
 *
 * Two deliberate differences from favorites.ts:
 *   1. Entries are recorded automatically (on 계산), not by an explicit user
 *      action. A persistence failure must therefore never surface an error to
 *      the user or block the calculation — every writer returns the list only.
 *   2. Dedup is by formula and is CASE-SENSITIVE: `Co` (cobalt) and `CO`
 *      (carbon monoxide) are different compounds and must not collapse.
 */

import type { SearchHistoryEntry } from '../types';
import { SEARCH_HISTORY_SCHEMA_VERSION } from '../types';

// ── Constants ─────────────────────────────────────────────────────────────────

export const SEARCH_HISTORY_STORAGE_KEY = 'isotope-search-history-v1';

/** Maximum number of retained searches. Guards against localStorage quota errors. */
export const SEARCH_HISTORY_MAX_COUNT = 50;

// ── Read ──────────────────────────────────────────────────────────────────────

/**
 * Load the search history, newest first.
 * Returns [] on any parse error or missing key — never throws.
 * Silently drops entries whose schemaVersion does not match the current version.
 */
export function loadSearchHistory(): SearchHistoryEntry[] {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as unknown[]).filter(isValidEntry);
  } catch {
    // JSON.parse failure or localStorage unavailable (e.g. private-browsing quota)
    return [];
  }
}

// ── Write ─────────────────────────────────────────────────────────────────────

/**
 * Record a search. Re-searching a compound moves it to the top rather than
 * adding a duplicate, and refreshes its stored name.
 *
 * A blank formula is ignored (the caller only reaches here on a valid parse,
 * but the guard keeps the stored list clean regardless).
 *
 * @returns Updated list. Never throws, never reports an error — on a
 *          persistence failure the returned list is still correct in memory.
 */
export function addSearchHistory(
  current: SearchHistoryEntry[],
  formula: string,
  compoundName = '',
): SearchHistoryEntry[] {
  const trimmedFormula = formula.trim();
  if (!trimmedFormula) return current;

  const newEntry: SearchHistoryEntry = {
    schemaVersion: SEARCH_HISTORY_SCHEMA_VERSION,
    id: `${Date.now()}-${trimmedFormula}`,
    formula: trimmedFormula,
    compoundName: compoundName.trim(),
    searchedAt: new Date().toISOString(),
  };

  // Case-sensitive dedup — see file header.
  const deduped = current.filter((e) => e.formula !== trimmedFormula);
  const updated = [newEntry, ...deduped].slice(0, SEARCH_HISTORY_MAX_COUNT);

  persist(updated);
  return updated;
}

/**
 * Remove one entry by id.
 * @returns Updated list. Never throws.
 */
export function removeSearchHistory(
  current: SearchHistoryEntry[],
  id: string,
): SearchHistoryEntry[] {
  const updated = current.filter((e) => e.id !== id);
  persist(updated);
  return updated;
}

/**
 * Remove every entry.
 * @returns The empty list. Never throws.
 */
export function clearSearchHistory(): SearchHistoryEntry[] {
  persist([]);
  return [];
}

// ── Internal ──────────────────────────────────────────────────────────────────

function persist(entries: SearchHistoryEntry[]): void {
  try {
    localStorage.setItem(SEARCH_HISTORY_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Best-effort: in-memory state stays correct even if the write fails.
  }
}

function isValidEntry(item: unknown): item is SearchHistoryEntry {
  if (typeof item !== 'object' || item === null) return false;
  const e = item as Record<string, unknown>;
  return (
    e.schemaVersion === SEARCH_HISTORY_SCHEMA_VERSION &&
    typeof e.id === 'string' &&
    typeof e.formula === 'string' &&
    typeof e.compoundName === 'string' &&
    typeof e.searchedAt === 'string'
  );
}
