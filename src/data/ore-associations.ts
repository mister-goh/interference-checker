/**
 * src/data/ore-associations.ts
 *
 * Ore-origin (geochemical co-occurrence) impurity map — "원광물 기인성".
 *
 * Distinct from congeners.ts: congeners are same-group / chemically
 * near-inseparable pairs (Zr↔Hf). This map instead lists elements that
 * co-occur with a central metal *in its ore minerals* and therefore tend to
 * follow it through beneficiation/refining as trace impurities. In ICP-MS
 * these produce isobaric and polyatomic (e.g. UO⁺, ThO⁺) interferences.
 *
 * Basis (established geochemistry / mineralogy, NOT lot-specific):
 *  - Zr (zircon ZrSiO₄): concentrates Hf, and is a well-known host of U, Th, Y
 *    and the REE (radiometric dating minerals).
 *  - Ti (ilmenite FeTiO₃ / rutile TiO₂): Fe matrix, plus V, Nb, Ta, Cr, Mn.
 *  - Nb ↔ Ta (columbite–tantalite (Fe,Mn)(Nb,Ta)₂O₆): each other + Sn, W, Ti,
 *    Fe, Mn (the classic "coltan" assemblage).
 *  - Sn (cassiterite SnO₂): Ta, Nb, W, Fe, Ti (greisen/pegmatite affinity).
 *  - W (wolframite (Fe,Mn)WO₄ / scheelite CaWO₄): Mo, Mn, Fe, Sn, Nb.
 *  - Mo (molybdenite MoS₂): Re, W, Cu (porphyry association; Re tracks Mo).
 *  - Light REE (monazite (Ce,La,Nd)PO₄): Th, U, Y and neighbouring REE.
 *  - Heavy REE / Y (xenotime YPO₄): U, Th, Zr, and heavy REE.
 *  - Al (bauxite): Ga, Ti, Fe, V (Ga is recovered from Bayer-process liquor).
 *  - Zn (sphalerite ZnS): Cd, Ga, In, Ge, Fe, Mn (chalcophile minors).
 *  - Ni (laterite / pentlandite): Co, Fe, Mn, Cr, Cu.
 *
 * `defaultImpurityPct` is a CONSERVATIVE default only — real levels depend on
 * the ore body, grade, and refining route, so the UI lets the user override.
 * These weights scale interference severity (engine ElementWeights); they are a
 * "possibility alert", not a quantitative prediction.
 */

export interface OreAssociation {
  symbol: string
  /** Default assumed co-occurring impurity level (%) — user-overridable. */
  defaultImpurityPct: number
  /** Short mineral / rationale note for display. */
  note?: string
}

export const ORE_ASSOCIATIONS: Record<string, OreAssociation[]> = {
  // ── Zircon group — hosts of radioelements + Y/REE ──
  Zr: [
    { symbol: 'Hf', defaultImpurityPct: 2, note: '지르콘' },
    { symbol: 'U', defaultImpurityPct: 0.1, note: '지르콘' },
    { symbol: 'Th', defaultImpurityPct: 0.1, note: '지르콘' },
    { symbol: 'Y', defaultImpurityPct: 0.5, note: '지르콘' },
  ],
  Hf: [
    { symbol: 'Zr', defaultImpurityPct: 2, note: '지르콘' },
    { symbol: 'U', defaultImpurityPct: 0.1, note: '지르콘' },
    { symbol: 'Th', defaultImpurityPct: 0.1, note: '지르콘' },
  ],

  // ── Ti oxides — ilmenite / rutile ──
  Ti: [
    { symbol: 'Fe', defaultImpurityPct: 2, note: '일메나이트' },
    { symbol: 'V', defaultImpurityPct: 0.5, note: '일메나이트/루타일' },
    { symbol: 'Nb', defaultImpurityPct: 0.3, note: '루타일' },
    { symbol: 'Ta', defaultImpurityPct: 0.1, note: '루타일' },
  ],

  // ── Columbite–tantalite ("coltan") ──
  Nb: [
    { symbol: 'Ta', defaultImpurityPct: 1, note: '콜럼바이트–탄탈라이트' },
    { symbol: 'Sn', defaultImpurityPct: 0.5, note: '콜탄 공존' },
    { symbol: 'W', defaultImpurityPct: 0.3, note: '콜탄 공존' },
    { symbol: 'Ti', defaultImpurityPct: 0.5, note: '콜탄 공존' },
    { symbol: 'Fe', defaultImpurityPct: 1, note: '콜탄 모광' },
    { symbol: 'Mn', defaultImpurityPct: 0.5, note: '콜탄 모광' },
  ],
  Ta: [
    { symbol: 'Nb', defaultImpurityPct: 1, note: '콜럼바이트–탄탈라이트' },
    { symbol: 'Sn', defaultImpurityPct: 0.5, note: '콜탄 공존' },
    { symbol: 'W', defaultImpurityPct: 0.3, note: '콜탄 공존' },
    { symbol: 'Ti', defaultImpurityPct: 0.5, note: '콜탄 공존' },
    { symbol: 'Fe', defaultImpurityPct: 1, note: '콜탄 모광' },
    { symbol: 'Mn', defaultImpurityPct: 0.5, note: '콜탄 모광' },
  ],

  // ── Cassiterite ──
  Sn: [
    { symbol: 'Ta', defaultImpurityPct: 0.3, note: '카시터라이트/그라이젠' },
    { symbol: 'Nb', defaultImpurityPct: 0.3, note: '카시터라이트/그라이젠' },
    { symbol: 'W', defaultImpurityPct: 0.3, note: '그라이젠 공존' },
    { symbol: 'Fe', defaultImpurityPct: 1, note: '카시터라이트' },
  ],

  // ── Wolframite / scheelite ──
  W: [
    { symbol: 'Mo', defaultImpurityPct: 0.5, note: '셸라이트/휘수연광 공존' },
    { symbol: 'Mn', defaultImpurityPct: 0.5, note: '볼프라마이트' },
    { symbol: 'Fe', defaultImpurityPct: 1, note: '볼프라마이트' },
    { symbol: 'Sn', defaultImpurityPct: 0.3, note: '그라이젠 공존' },
    { symbol: 'Nb', defaultImpurityPct: 0.2, note: '공존' },
  ],

  // ── Molybdenite — Re tracks Mo ──
  Mo: [
    { symbol: 'Re', defaultImpurityPct: 0.05, note: '휘수연광(레늄 부화)' },
    { symbol: 'W', defaultImpurityPct: 0.5, note: '반암 공존' },
    { symbol: 'Cu', defaultImpurityPct: 0.5, note: '반암동 공존' },
  ],

  // ── Light REE — monazite ──
  La: [
    { symbol: 'Ce', defaultImpurityPct: 2, note: '모나자이트' },
    { symbol: 'Nd', defaultImpurityPct: 1, note: '모나자이트' },
    { symbol: 'Th', defaultImpurityPct: 0.5, note: '모나자이트(방사성)' },
    { symbol: 'Y', defaultImpurityPct: 0.5, note: '모나자이트' },
  ],
  Ce: [
    { symbol: 'La', defaultImpurityPct: 2, note: '모나자이트' },
    { symbol: 'Nd', defaultImpurityPct: 2, note: '모나자이트' },
    { symbol: 'Th', defaultImpurityPct: 0.5, note: '모나자이트(방사성)' },
  ],
  Nd: [
    { symbol: 'Ce', defaultImpurityPct: 2, note: '모나자이트' },
    { symbol: 'La', defaultImpurityPct: 1, note: '모나자이트' },
    { symbol: 'Pr', defaultImpurityPct: 1, note: '모나자이트' },
    { symbol: 'Th', defaultImpurityPct: 0.5, note: '모나자이트(방사성)' },
  ],

  // ── Heavy REE / Y — xenotime ──
  Y: [
    { symbol: 'Dy', defaultImpurityPct: 1, note: '제노타임' },
    { symbol: 'Er', defaultImpurityPct: 1, note: '제노타임' },
    { symbol: 'Yb', defaultImpurityPct: 1, note: '제노타임' },
    { symbol: 'U', defaultImpurityPct: 0.2, note: '제노타임(방사성)' },
    { symbol: 'Th', defaultImpurityPct: 0.2, note: '제노타임(방사성)' },
  ],

  // ── Bauxite — Ga recovered from Al ──
  Al: [
    { symbol: 'Ga', defaultImpurityPct: 0.1, note: '보크사이트(Bayer액 부화)' },
    { symbol: 'Ti', defaultImpurityPct: 1, note: '보크사이트' },
    { symbol: 'Fe', defaultImpurityPct: 2, note: '보크사이트' },
    { symbol: 'V', defaultImpurityPct: 0.2, note: '보크사이트' },
  ],

  // ── Sphalerite — chalcophile minors ──
  Zn: [
    { symbol: 'Cd', defaultImpurityPct: 0.5, note: '섬아연석' },
    { symbol: 'Ga', defaultImpurityPct: 0.1, note: '섬아연석' },
    { symbol: 'In', defaultImpurityPct: 0.1, note: '섬아연석' },
    { symbol: 'Ge', defaultImpurityPct: 0.1, note: '섬아연석' },
  ],

  // ── Ni laterite / sulfide ──
  Ni: [
    { symbol: 'Co', defaultImpurityPct: 1, note: '펜틀란다이트/라테라이트' },
    { symbol: 'Fe', defaultImpurityPct: 2, note: '니켈 모광' },
    { symbol: 'Cu', defaultImpurityPct: 0.5, note: '황화광 공존' },
    { symbol: 'Cr', defaultImpurityPct: 0.5, note: '라테라이트' },
  ],
}

/** Ore-origin associations for an element symbol (empty array when none). */
export function getOreAssociations(symbol: string): OreAssociation[] {
  return ORE_ASSOCIATIONS[symbol] ?? []
}
