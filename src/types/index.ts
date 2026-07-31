// Types matching PRD/02_DATA_MODEL.md exactly
// Generated for Isotope Searcher Phase 1

export interface Element {
  symbol: string;
  name: string;
  atomicNumber: number;
  icpmsMeasurable: boolean;
}

export interface Isotope {
  elementSymbol: string;
  massNumber: number;
  exactMass: number;
  abundance: number; // % (e.g. 27.28)
}

export interface Compound {
  id: string;
  name: string;
  formula: string;
  composition: Record<string, number>; // { Hf: 1, Cl: 4 }
  category?: string;
  isBuiltin: boolean;
}

export type InterferenceType = 'isobaric' | 'polyatomic' | 'doubly-charged';
export type Severity = 'high' | 'medium' | 'low';
export type InterferenceSource = 'calculated' | 'curated';

export interface Interference {
  type: InterferenceType;
  composition: string; // display string e.g. "⁴⁰Ar³⁵Cl⁺"
  targetMass: number;
  precursorElements: string[];
  severity: Severity;
  source: InterferenceSource;
  precursorAbundanceProduct: number; // % — used to compute severity
}

/**
 * 판정 축은 "측정 모드로 해결되는가" 하나다.
 *   clean         — 간섭 없음
 *   avoidable     — KED(He)로 회피 가능
 *   mode-required — DRC 반응가스가 필요
 *   difficult     — 어떤 모드로도 해결 안 됨 (동질량 간섭 또는 시료 주성분)
 * 필요한 모드를 현재 기기가 보유했는지는 판정이 아니라 Recommendation.modeAvailable
 * 로 표현한다 — 모드를 켜면 해결되는 상황을 '분석 불가'로 덮어버리지 않기 위해서다.
 */
export type RecommendationStatus = 'clean' | 'avoidable' | 'mode-required' | 'difficult';
export type MeasurementMode = 'Standard' | 'KED(He)' | 'DRC(NH3)' | 'DRC(O2)' | 'DRC(H2)';

/**
 * Instrument hardware capabilities.
 * Standard mode is always available and excluded from this type.
 * DRC is split per reaction gas (NH3/O2/H2) — the instrument may have only some
 * gases plumbed. Engine treats "DRC available" as "any gas enabled" and picks a
 * specific enabled gas (preference + fallback).
 */
export interface InstrumentCapabilities {
  KED: boolean; // KED(He) collision cell available
  DRC: {
    NH3: boolean;
    O2: boolean;
    H2: boolean;
  };
}

// Per-isotope analysis breakdown for an element (used by the detail popup).
export interface IsotopeDetail {
  massNumber: number;
  exactMass: number;
  abundance: number; // %
  status: RecommendationStatus;
  recommendedMode: MeasurementMode; // mode needed if this mass were used
  interferences: Interference[];    // self-isobaric removed
  isRecommended: boolean;
}

export interface Recommendation {
  elementSymbol: string;
  elementName: string; // full element name (e.g. "Silver") — display + sortable column
  recommendedMass: number;
  abundance: number; // % of recommended isotope
  interferences: Interference[];
  status: RecommendationStatus;
  /**
   * status === 'difficult' 인 이유. 대처가 같아(둘 다 모드로 해결 불가) 판정은
   * 하나지만, 표와 설명문에서 이유를 밝히려면 구분이 필요하다.
   *   'isobaric' — 동질량 간섭. 어떤 모드도 제거하지 못한다.
   *   'matrix'   — 시료의 주성분이라 미량 정량 대상이 아니다.
   * status 가 'difficult' 가 아니면 undefined.
   */
  difficultReason?: 'isobaric' | 'matrix';
  recommendedMode: MeasurementMode;
  /**
   * recommendedMode 를 현재 기기 구성으로 쓸 수 있는가.
   * false 면 그 모드를 켜야 한다는 뜻 — UI가 「미보유」로 드러낸다.
   * Standard 는 항상 true.
   */
  modeAvailable: boolean;
  alternativeMasses: number[];
  isotopes: IsotopeDetail[]; // all isotopes of the element, mass ascending
}

// Matrix toggle state — which background elements are active
export interface MatrixState {
  Ar: boolean; // always true, plasma background; not user-controllable
  H: boolean;
  N: boolean;
  O: boolean;
  C: boolean;
  // Cl included for HCl/HCl-containing matrices; user-toggled
  Cl: boolean;
}

// Schema version for localStorage — bump when shape changes to avoid stale reads
export const FAVOURITES_SCHEMA_VERSION = 1 as const;

// User-saved favorite compound (localStorage schema v1)
export interface FavoriteCompound {
  schemaVersion: typeof FAVOURITES_SCHEMA_VERSION;
  id: string;
  name: string;
  formula: string;
  savedAt: string; // ISO 8601 UTC
}

// Schema version for search-history localStorage — bump when shape changes
export const SEARCH_HISTORY_SCHEMA_VERSION = 1 as const;

/**
 * One past search, recorded automatically when 계산 runs.
 * Stores only the compound identity — restoring re-fills the input, it does not
 * touch instrument settings (those are per-lab and shouldn't be overwritten).
 * For full-state snapshots see SavedAnalysis.
 */
export interface SearchHistoryEntry {
  schemaVersion: typeof SEARCH_HISTORY_SCHEMA_VERSION;
  id: string;
  formula: string;
  compoundName: string;
  searchedAt: string; // ISO 8601 UTC
}

// Schema version for element-preset localStorage — bump when shape changes
export const PRESETS_SCHEMA_VERSION = 1 as const;

// User-saved set of guaranteed/frequently-checked elements (localStorage schema v1)
export interface ElementPreset {
  schemaVersion: typeof PRESETS_SCHEMA_VERSION;
  id: string;
  name: string;
  symbols: string[]; // measurable element symbols, e.g. ['Na', 'Fe', 'Cu']
  savedAt: string; // ISO 8601 UTC
}

// Schema version for saved-analysis localStorage — bump when shape changes
export const SAVED_ANALYSIS_SCHEMA_VERSION = 1 as const;

/**
 * A full analysis snapshot — all the input state needed to reproduce a result.
 * Results are NOT stored; restoring re-runs the (deterministic) engine.
 */
export interface SavedAnalysis {
  schemaVersion: typeof SAVED_ANALYSIS_SCHEMA_VERSION;
  id: string;
  name: string;
  savedAt: string; // ISO 8601 UTC
  // Inputs that determine the result
  formula: string;
  compoundName: string;
  matrix: MatrixState;
  caps: InstrumentCapabilities;
  congenerEnabled: boolean;
  /** Ore-origin association reflection. Optional — older snapshots predate it. */
  oreEnabled?: boolean;
  congenerOverrides: Record<string, number>;
  customCongeners: Record<string, number>;
  // View state (does not affect the computed result; restored for fidelity)
  activePresetId: string | null;
  activeStatuses: RecommendationStatus[];
  sorting: { id: string; desc: boolean }[];
}
