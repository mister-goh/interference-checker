/**
 * src/engine/matrix-status.test.ts
 *
 * 판정 축은 "측정 모드로 해결되는가" 하나다.
 *   difficult      — 어떤 모드로도 해결 안 됨 (동질량 간섭 / 시료 주성분)
 *   mode-required  — DRC 가 필요. 지금 보유했는지는 modeAvailable 이 말한다.
 *
 * WCl6 를 ICP-MS 로 분석할 때 W 는 %-수준으로 들어있는 시료 자체이므로,
 * 어떤 측정 모드로도 미량 W 를 정량할 수 없다.
 */

import { describe, it, expect } from 'vitest';
import { recommend, explainRecommendation } from './recommend';
import type { Composition } from './formula-parser';
import type { InstrumentCapabilities, MatrixState } from '../types';

const HNO3_MATRIX: MatrixState = {
  Ar: true, H: true, N: true, O: true, C: false, Cl: false,
};

const CAPS_ALL: InstrumentCapabilities = {
  KED: true, DRC: { NH3: true, O2: true, H2: true },
};
const CAPS_NONE: InstrumentCapabilities = {
  KED: false, DRC: { NH3: false, O2: false, H2: false },
};
const CAPS_NH3_ONLY: InstrumentCapabilities = {
  KED: true, DRC: { NH3: true, O2: false, H2: false },
};

// WCl6 — 텅스텐 헥사클로라이드. W 가 매트릭스, Cl 은 ICP-MS 측정 대상이 아니다.
const WCL6: Composition = { W: 1, Cl: 6 };
const WCL6_MATRIX_ELEMENTS = ['W', 'Cl'];

const find = (recs: ReturnType<typeof recommend>, sym: string) =>
  recs.find(r => r.elementSymbol === sym);

describe('매트릭스 원소 판정', () => {
  it('화학식 구성 원소는 분석 곤란으로 판정된다', () => {
    const w = find(recommend(WCL6, HNO3_MATRIX, CAPS_ALL, {}, WCL6_MATRIX_ELEMENTS), 'W')!;
    expect(w.status).toBe('difficult');
    expect(w.difficultReason).toBe('matrix');
  });

  it('매트릭스 원소의 권장 모드는 Standard 이고 보유로 표시된다', () => {
    const w = find(recommend(WCL6, HNO3_MATRIX, CAPS_ALL, {}, WCL6_MATRIX_ELEMENTS), 'W')!;
    expect(w.recommendedMode).toBe('Standard');
    // Standard 는 항상 쓸 수 있으므로 「미보유」가 붙으면 안 된다.
    expect(w.modeAvailable).toBe(true);
  });

  it('모드를 모두 꺼도 매트릭스 판정은 그대로다 — 모드로 해결되지 않는다', () => {
    const on = find(recommend(WCL6, HNO3_MATRIX, CAPS_ALL, {}, WCL6_MATRIX_ELEMENTS), 'W')!;
    const off = find(recommend(WCL6, HNO3_MATRIX, CAPS_NONE, {}, WCL6_MATRIX_ELEMENTS), 'W')!;
    expect(on.status).toBe('difficult');
    expect(off.status).toBe('difficult');
    expect(on.difficultReason).toBe('matrix');
    expect(off.difficultReason).toBe('matrix');
  });

  it('매트릭스 원소도 질량·존재비·간섭 정보는 그대로 채워진다', () => {
    const w = find(recommend(WCL6, HNO3_MATRIX, CAPS_ALL, {}, WCL6_MATRIX_ELEMENTS), 'W')!;
    expect(w.recommendedMass).toBeGreaterThan(0);
    expect(w.abundance).toBeGreaterThan(0);
    expect(Array.isArray(w.interferences)).toBe(true);
    expect(w.isotopes.length).toBeGreaterThan(0);
  });

  it('매트릭스 원소는 모든 동위원소가 분석 곤란이다 — 요약과 상세가 어긋나지 않는다', () => {
    const w = find(recommend(WCL6, HNO3_MATRIX, CAPS_ALL, {}, WCL6_MATRIX_ELEMENTS), 'W')!;
    expect(w.isotopes.every(i => i.status === 'difficult')).toBe(true);
    expect(w.isotopes.every(i => i.recommendedMode === 'Standard')).toBe(true);
  });

  it('화합물에 없는 원소는 영향을 받지 않는다', () => {
    const withMatrix = recommend(WCL6, HNO3_MATRIX, CAPS_ALL, {}, WCL6_MATRIX_ELEMENTS);
    const without = recommend(WCL6, HNO3_MATRIX, CAPS_ALL, {}, []);
    for (const sym of ['Ag', 'Fe', 'Cu', 'Ni']) {
      const a = find(withMatrix, sym);
      const b = find(without, sym);
      expect(a?.status).toBe(b?.status);
      expect(a?.recommendedMass).toBe(b?.recommendedMass);
      expect(a?.difficultReason).toBe(b?.difficultReason);
    }
  });

  it('matrixElements 를 생략하면 기존 동작이 유지된다 (하위 호환)', () => {
    const w = find(recommend(WCL6, HNO3_MATRIX, CAPS_ALL), 'W')!;
    // 매트릭스 규칙이 적용되지 않으므로 분광 간섭만으로 판정된다.
    expect(w.difficultReason).not.toBe('matrix');
  });

  it('매트릭스가 아닌 분석 곤란은 사유가 isobaric 이다', () => {
    // In 은 동위원소가 113·115 둘뿐인데 Cd-113 과 Sn-115 가 각각 겹쳐
    // 모든 질량이 막힌다 — 어떤 모드로도 제거할 수 없는 진짜 동질량 사례다.
    const CD_SN: Composition = { Cd: 1, Sn: 1 };
    const recs = recommend(CD_SN, HNO3_MATRIX, CAPS_ALL, {}, ['Cd', 'Sn']);
    const indium = find(recs, 'In')!;
    expect(indium.status).toBe('difficult');
    expect(indium.difficultReason).toBe('isobaric');
    // 매트릭스가 아니므로 「매트릭스 주성분」으로 표시되면 안 된다.
    expect(indium.difficultReason).not.toBe('matrix');
  });

  it('같은 화면에서 매트릭스와 동질량이 사유로 구분된다', () => {
    const recs = recommend({ Cd: 1, Sn: 1 }, HNO3_MATRIX, CAPS_ALL, {}, ['Cd', 'Sn']);
    expect(find(recs, 'Cd')!.difficultReason).toBe('matrix');
    expect(find(recs, 'Sn')!.difficultReason).toBe('matrix');
    expect(find(recs, 'In')!.difficultReason).toBe('isobaric');
  });

  it('분석 곤란이 아닌 원소에는 사유가 붙지 않는다', () => {
    const recs = recommend(WCL6, HNO3_MATRIX, CAPS_ALL, {}, WCL6_MATRIX_ELEMENTS);
    for (const r of recs) {
      if (r.status !== 'difficult') expect(r.difficultReason).toBeUndefined();
    }
  });
});

describe('모드 보유 여부 (modeAvailable)', () => {
  it('DRC 를 전부 끄면 모드 필요 판정은 유지되고 미보유로 표시된다', () => {
    // 통합 전에는 이런 원소가 「분석 불가」+Standard 로 떨어져
    // 무엇을 켜야 하는지 알 수 없었다.
    const recs = recommend(WCL6, HNO3_MATRIX, CAPS_NONE, {}, WCL6_MATRIX_ELEMENTS);
    const gated = recs.filter(r => r.status === 'mode-required');
    expect(gated.length).toBeGreaterThan(0);
    expect(gated.every(r => r.modeAvailable === false)).toBe(true);
    // 필요한 가스 이름이 반드시 드러나야 한다 — Standard 로 뭉개면 안 된다.
    expect(gated.every(r => r.recommendedMode.startsWith('DRC('))).toBe(true);
  });

  it('필요한 가스를 켜면 미보유 표시가 사라진다', () => {
    const off = recommend(WCL6, HNO3_MATRIX, CAPS_NONE, {}, WCL6_MATRIX_ELEMENTS);
    const on = recommend(WCL6, HNO3_MATRIX, CAPS_NH3_ONLY, {}, WCL6_MATRIX_ELEMENTS);
    const sym = off.find(r => r.status === 'mode-required')!.elementSymbol;
    expect(find(off, sym)!.modeAvailable).toBe(false);
    expect(find(on, sym)!.modeAvailable).toBe(true);
  });

  it('모드를 모두 보유하면 미보유 원소가 없다', () => {
    const recs = recommend(WCL6, HNO3_MATRIX, CAPS_ALL, {}, WCL6_MATRIX_ELEMENTS);
    expect(recs.every(r => r.modeAvailable === true)).toBe(true);
  });

  it('Standard 권장 원소는 항상 보유로 표시된다', () => {
    const recs = recommend(WCL6, HNO3_MATRIX, CAPS_NONE, {}, WCL6_MATRIX_ELEMENTS);
    for (const r of recs) {
      if (r.recommendedMode === 'Standard') expect(r.modeAvailable).toBe(true);
    }
  });
});

describe('설명문', () => {
  it('매트릭스는 모드를 켜라는 안내 대신 매트릭스 설명이 나온다', () => {
    const w = find(recommend(WCL6, HNO3_MATRIX, CAPS_ALL, {}, WCL6_MATRIX_ELEMENTS), 'W')!;
    const reason = explainRecommendation(w);
    expect(reason).toContain('매트릭스');
    // 매트릭스는 기기 설정으로 해결되지 않으므로 이 안내가 나가면 안 된다.
    expect(reason).not.toContain('활성화');
  });

  it('모드 미보유는 무엇을 켜야 하는지 알려준다', () => {
    const recs = recommend(WCL6, HNO3_MATRIX, CAPS_NONE, {}, WCL6_MATRIX_ELEMENTS);
    const gated = recs.find(r => r.modeAvailable === false && r.isotopes.length > 1)!;
    const reason = explainRecommendation(gated);
    expect(reason).toContain('활성화');
    expect(reason).toContain(gated.recommendedMode);
  });
});
