/**
 * recommend.ts
 *
 * For each ICP-MS-measurable element, picks the best isotope mass to measure
 * given the computed interferences, then returns a ranked Recommendation list.
 *
 * Fallback order (status priority):
 *   clean > avoidable > mode-required > difficult > not-analyzable
 *
 * Tie-break within same status (fully deterministic — required for export
 * snapshot stability):
 *   1. abundance descending
 *   2. massNumber ascending
 *
 * Monoisotopic elements (e.g. As-75) receive alternativeMasses = [].
 *
 * DRC/KED mode assignment rules:
 *   clean         → Standard
 *   avoidable     → KED(He)   (low/medium polyatomic reducible by He KED)
 *   mode-required → a DRC gas (NH3/O2/H2). Preference by interference type
 *                   (oxide-only → O2, otherwise NH3), falling back to any other
 *                   ENABLED DRC gas (priority NH3 > O2 > H2). Never names a
 *                   disabled gas. H2 is recommended only as a fallback / when it
 *                   is the sole enabled gas.
 *   difficult     → Standard  (isobaric — no reliable mode for all-mass interference)
 *   not-analyzable → Standard (caps-gated — user should enable a required mode)
 *
 * Pure function — no React/DOM/I-O dependencies.
 */

import type {
  Interference,
  InstrumentCapabilities,
  IsotopeDetail,
  MeasurementMode,
  MatrixState,
  Recommendation,
  RecommendationStatus,
} from '../types';
import type { Composition } from './formula-parser';
import { ELEMENTS, ISOTOPES } from '../data/isotopes';
import { generateInterferences } from './interference';
import type { ElementWeights } from './interference';

// ─────────────────────────────────────────────────────────────────────────────
// Status priority (lower index = better)
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_RANK: Record<RecommendationStatus, number> = {
  clean:            0,
  avoidable:        1,
  'mode-required':  2,
  difficult:        3,
};

// Engine fallback when caps omitted: permissive (every mode available) so that
// 2-arg recommend() callers keep the original behaviour. The App seeds its own
// user-facing default (NH3-only) separately — these two roles are intentionally
// distinct (engine = backward-compat fallback, App = the user's instrument).
const DEFAULT_CAPS: InstrumentCapabilities = {
  KED: true,
  DRC: { NH3: true, O2: true, H2: true },
};

// "DRC available" = at least one reaction gas is enabled.
const anyDRC = (caps: InstrumentCapabilities): boolean =>
  caps.DRC.NH3 || caps.DRC.O2 || caps.DRC.H2;

/**
 * 권장 모드를 현재 기기 구성으로 실제 쓸 수 있는가.
 * 판정(어떤 모드가 필요한가)과 보유 여부를 분리하기 위한 축이다 — 모드를 켜면
 * 해결되는 상황이 '분석 곤란'으로 묻히지 않도록 UI가 이 값을 「미보유」로 드러낸다.
 * Standard 는 항상 사용 가능하다.
 */
function isModeAvailable(
  mode: MeasurementMode,
  caps: InstrumentCapabilities,
): boolean {
  if (mode === 'Standard') return true;
  if (mode === 'KED(He)') return caps.KED;
  if (mode === 'DRC(NH3)') return caps.DRC.NH3;
  if (mode === 'DRC(O2)') return caps.DRC.O2;
  return caps.DRC.H2; // DRC(H2)
}

// ─────────────────────────────────────────────────────────────────────────────
// Main entry point
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Run the full recommendation pipeline for a compound.
 *
 * @param compoundComposition  Parsed element → atom-count map
 * @param matrix               Active matrix toggle state
 * @param caps                 Instrument capabilities (default: KED+DRC both ON)
 * @param weights              Per-element fractional presence (trace impurities < 1)
 * @param matrixElements       화학식 구성 원소 — 시료의 주성분이라 미량 정량 대상이
 *                             아니다. WCl6 의 W 를 미량 W 로 잴 수는 없다. 어떤 모드로도
 *                             해결되지 않으므로 분광 간섭과 무관하게 not-analyzable 로
 *                             확정한다. 기본값 [] — 기존 2·3·4인자 호출은 그대로 동작한다.
 * @returns One Recommendation per ICP-MS-measurable element
 */
export function recommend(
  compoundComposition: Composition,
  matrix: MatrixState,
  caps: InstrumentCapabilities = DEFAULT_CAPS,
  weights: ElementWeights = {},
  matrixElements: readonly string[] = [],
): Recommendation[] {
  // Collect all measurable elements
  const measurableElements = ELEMENTS.filter(el => el.icpmsMeasurable);

  // Build isotope lookup per element
  const isotopesByElement = new Map<string, typeof ISOTOPES>();
  for (const iso of ISOTOPES) {
    const list = isotopesByElement.get(iso.elementSymbol) ?? [];
    list.push(iso);
    isotopesByElement.set(iso.elementSymbol, list);
  }

  const recommendations: Recommendation[] = [];

  for (const element of measurableElements) {
    const isotopes = isotopesByElement.get(element.symbol) ?? [];
    if (isotopes.length === 0) continue;

    // For each isotope, compute all interferences at that mass
    const candidates: Array<{
      massNumber: number;
      exactMass: number;
      abundance: number;
      interferences: Interference[];
      status: RecommendationStatus;
    }> = [];

    for (const iso of isotopes) {
      const interferences = generateInterferences(
        iso.massNumber,
        compoundComposition,
        matrix,
        weights,
      );

      // Remove self-isobaric (same element) — the analyte IS this isotope
      const relevant = interferences.filter(
        inf => !inf.precursorElements.every(el => el === element.symbol)
               || inf.type !== 'isobaric',
      );

      const status = classifyStatus(relevant, caps);

      candidates.push({
        massNumber: iso.massNumber,
        exactMass: iso.exactMass,
        abundance: iso.abundance,
        interferences: relevant,
        status,
      });
    }

    // Sort candidates by status rank, then abundance desc, then massNumber asc
    candidates.sort((a, b) => {
      const rankDiff = STATUS_RANK[a.status] - STATUS_RANK[b.status];
      if (rankDiff !== 0) return rankDiff;
      if (b.abundance !== a.abundance) return b.abundance - a.abundance;
      return a.massNumber - b.massNumber;
    });

    const best = candidates[0];
    const alternativeMasses = isotopes.length === 1
      ? []
      : candidates.slice(1).map(c => c.massNumber);

    // 매트릭스 원소는 분광 간섭 판정을 덮어쓴다. 질량을 바꿔도, 모드를 켜도
    // 시료의 주성분을 미량으로 잴 수는 없다 — 모든 동위원소가 동일하게 불가다.
    // 질량·존재비·간섭 목록은 그대로 둔다 (어떤 간섭이 있는지는 여전히 정보다).
    const isMatrix = matrixElements.includes(element.symbol);

    const status: RecommendationStatus = isMatrix ? 'difficult' : best.status;
    const recommendedMode: MeasurementMode = isMatrix
      ? 'Standard'
      : assignMode(best.status, best.interferences, caps);
    const difficultReason: Recommendation['difficultReason'] =
      status === 'difficult' ? (isMatrix ? 'matrix' : 'isobaric') : undefined;

    // Per-isotope breakdown (mass ascending) for the detail popup.
    const isotopeDetails: IsotopeDetail[] = candidates
      .map(c => ({
        massNumber: c.massNumber,
        exactMass: c.exactMass,
        abundance: c.abundance,
        status: isMatrix ? ('difficult' as RecommendationStatus) : c.status,
        recommendedMode: isMatrix
          ? ('Standard' as MeasurementMode)
          : assignMode(c.status, c.interferences, caps),
        interferences: c.interferences,
        isRecommended: c.massNumber === best.massNumber,
      }))
      .sort((a, b) => a.massNumber - b.massNumber);

    recommendations.push({
      elementSymbol: element.symbol,
      elementName: element.name,
      recommendedMass: best.massNumber,
      abundance: best.abundance,
      interferences: best.interferences,
      status,
      difficultReason,
      recommendedMode,
      modeAvailable: isModeAvailable(recommendedMode, caps),
      alternativeMasses,
      isotopes: isotopeDetails,
    });
  }

  return recommendations;
}

// ─────────────────────────────────────────────────────────────────────────────
// Status classification
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Classify a mass based on its interference list and instrument capabilities.
 *
 * Judgement is based on the RESIDUAL interference set — interferences that the
 * available modes can remove are treated as removed, and the worst remaining
 * interference determines the status. Raw .some() short-circuit is avoided
 * to prevent mixed-interference misclassification (test case d).
 *
 * clean          — no interferences
 * avoidable      — only low/medium polyatomic (KED ON removes them)
 * mode-required  — high polyatomic or M²⁺ where the required mode is available
 * difficult      — isobaric interference (mode-independent, always difficult)
 * not-analyzable — required mode(s) are disabled by caps; enabling them would
 *                  resolve the interference (user action needed)
 *
 * Correction vs. original code:
 *   Low/medium M²⁺ was previously classified as 'avoidable' (:166 original).
 *   KED physically cannot remove doubly-charged ions (energy discrimination
 *   is insufficient). These cases are now mode-required (DRC ON) or
 *   not-analyzable (DRC OFF). The old comment "doubly-charged → avoidable"
 *   is removed.
 */
function classifyStatus(
  interferences: Interference[],
  caps: InstrumentCapabilities,
): RecommendationStatus {
  if (interferences.length === 0) return 'clean';

  // Isobaric: no mode can remove — always difficult regardless of caps.
  const hasIsobaric = interferences.some(i => i.type === 'isobaric');
  if (hasIsobaric) return 'difficult';

  // Separate interference types for residual-set analysis.
  const hasHighPolyatomic = interferences.some(
    i => i.type === 'polyatomic' && i.severity === 'high',
  );
  const hasLowMidPolyatomic = interferences.some(
    i => i.type === 'polyatomic' && (i.severity === 'medium' || i.severity === 'low'),
  );
  const hasDoublyCharged = interferences.some(i => i.type === 'doubly-charged');

  // ── Doubly-charged (M²⁺) — severity does not matter ──────────────────────
  // KED cannot remove doubly-charged ions regardless of severity.
  // Only DRC can. Evaluate first because a mixed mass (polyatomic+M²⁺) must
  // consider all residual interferences together (test case d).
  if (hasDoublyCharged) {
    // KED cannot remove M²⁺ — only DRC can. DRC 가 꺼져 있어도 판정은 그대로
    // mode-required 다: "DRC 가 필요하다"는 사실은 기기 구성과 무관하기 때문이다.
    // 보유 여부는 modeAvailable 로 따로 알린다.
    return 'mode-required';
  }

  // ── Polyatomic only ───────────────────────────────────────────────────────
  if (hasHighPolyatomic) {
    // High polyatomic requires DRC.
    return 'mode-required';
  }

  // Low/medium polyatomic only — KED(He) removes these.
  // KED 가 꺼져 있고 DRC 가 있으면 DRC 로 대체 가능하므로 mode-required 로 넘긴다
  // (이 대체 판단은 기존 로직 그대로 유지). 둘 다 없으면 원래 해법인 KED 를
  // 가리킨 채 avoidable 로 두고, 미보유 사실은 modeAvailable 이 전달한다.
  if (hasLowMidPolyatomic) {
    if (caps.KED) return 'avoidable';
    if (anyDRC(caps)) return 'mode-required';
    return 'avoidable';
  }

  // No interference matched any known type — treat as clean (defensive).
  return 'clean';
}

// ─────────────────────────────────────────────────────────────────────────────
// Mode assignment
// ─────────────────────────────────────────────────────────────────────────────

type DRCGas = 'NH3' | 'O2' | 'H2';

/**
 * Pick the DRC reaction gas to recommend for a mode-required mass, honouring
 * which gases are actually enabled (preference + fallback).
 *
 * Preference (unchanged heuristic): oxide-only interference (O present, no Ar)
 * → O2, otherwise → NH3. If the preferred gas is disabled, fall back to the
 * first enabled gas by priority NH3 (most versatile) > O2 > H2. Returns null
 * only when no DRC gas is enabled — which classifyStatus prevents for the
 * mode-required status (it gates on anyDRC).
 */
function pickDRCGas(
  interferences: Interference[],
  caps: InstrumentCapabilities,
): DRCGas | null {
  const hasDoublyCharged = interferences.some(i => i.type === 'doubly-charged');
  let preferred: DRCGas;
  if (hasDoublyCharged) {
    // Use O2 only when all polyatomic co-interferences are oxide-based (no Ar).
    const polyatomics = interferences.filter(i => i.type === 'polyatomic');
    const oxideOnly =
      polyatomics.length > 0 &&
      polyatomics.every(
        i => i.precursorElements.includes('O') && !i.precursorElements.includes('Ar'),
      );
    preferred = oxideOnly ? 'O2' : 'NH3';
  } else {
    const hasArBased = interferences.some(i => i.precursorElements.includes('Ar'));
    const hasOxideBased = interferences.some(
      i => i.type === 'polyatomic' &&
           i.precursorElements.includes('O') &&
           !i.precursorElements.includes('Ar'),
    );
    preferred = hasOxideBased && !hasArBased ? 'O2' : 'NH3';
  }

  // Preferred first, then fall back to any other enabled gas.
  const priority: DRCGas[] = [preferred, 'NH3', 'O2', 'H2'];
  for (const gas of priority) {
    if (caps.DRC[gas]) return gas;
  }
  // 활성 가스가 하나도 없어도 null 대신 '필요한' 가스를 돌려준다.
  // 사용자가 무엇을 켜야 하는지 알아야 하기 때문 — UI가 「미보유」로 표시한다.
  return preferred;
}

function assignMode(
  status: RecommendationStatus,
  interferences: Interference[],
  caps: InstrumentCapabilities,
): MeasurementMode {
  switch (status) {
    case 'clean':
      return 'Standard';

    case 'avoidable':
      // KED must be ON for this status to have been assigned.
      return 'KED(He)';

    case 'mode-required': {
      // 가스가 전부 꺼져 있어도 pickDRCGas 는 '필요한' 가스를 돌려준다.
      // null 분기는 방어용.
      const gas = pickDRCGas(interferences, caps);
      if (gas) return `DRC(${gas})`;
      return 'Standard';
    }

    case 'difficult':
      // No single-mode solution — report Standard with note in UI.
      return 'Standard';
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Recommendation rationale (pure, for the detail popup)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Human-readable (Korean) explanation of why the recommended mass was chosen,
 * derived from the per-isotope breakdown and the ranking (status > abundance >
 * massNumber). Pure function — no side effects.
 */
export function explainRecommendation(rec: Recommendation): string {
  // 매트릭스는 질량 선택의 문제가 아니므로 단일 동위원소 분기보다 먼저 처리한다.
  // (Au·Bi 처럼 동위원소가 하나인 원소가 주성분인 화합물에서 어긋나지 않도록)
  if (rec.difficultReason === 'matrix') {
    return `${rec.elementSymbol}는 이 시료의 주성분(매트릭스)이라 미량 분석 대상이 아닙니다. 측정 모드를 바꾸거나 다른 질량을 골라도 매트릭스 원소 자체는 정량할 수 없습니다.`;
  }
  const isos = rec.isotopes;
  if (isos.length <= 1) {
    return `단일 동위원소(m/z ${rec.recommendedMass})라 측정 질량 선택지가 없습니다.`;
  }
  const cleanCount = isos.filter(i => i.status === 'clean').length;
  const m = rec.recommendedMass;
  // 모드가 필요한데 지금 꺼져 있으면, 무엇을 켜야 하는지가 가장 중요한 정보다.
  const modeHint = rec.modeAvailable
    ? ''
    : ` 현재 기기 구성에는 ${rec.recommendedMode}가 없습니다 — 측정 모드 가용성에서 활성화해 보세요.`;
  switch (rec.status) {
    case 'clean':
      return cleanCount > 1
        ? `간섭 없는 질량이 ${cleanCount}개 있으며, 그중 존재비가 가장 높은 m/z ${m}을 선정했습니다.`
        : `유일하게 간섭이 없는 m/z ${m}을 선정했습니다.`;
    case 'avoidable':
      return `간섭이 없는 질량이 없어, He KED로 회피 가능한 질량 중 존재비가 가장 높은 m/z ${m}을 선정했습니다.${modeHint}`;
    case 'mode-required':
      return `모든 질량에 제거가 필요한 간섭이 있어, 판정 등급이 가장 양호하고 존재비가 높은 m/z ${m}을 선정했습니다 (${rec.recommendedMode} 필요).${modeHint}`;
    case 'difficult':
      return `모든 질량에 모드로 제거할 수 없는 동질량(isobaric) 간섭이 있어, 그중 존재비가 가장 높은 m/z ${m}을 선정했습니다.`;
  }
}
