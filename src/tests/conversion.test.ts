import { describe, expect, it } from 'vitest';
import {
  convertConcentration,
  convertDilutionFactorRatio,
  convertMassAmount,
  MISSING_MOLAR_MASS_HINT,
} from '../core/conversion.ts';
import { DIVIDE_BY_ZERO_ERROR, PPM_ASSUMPTION_NOTE } from '../core/units.ts';

function expectRelClose(actual: number, expected: number, tol = 1e-3): void {
  expect(Math.abs(actual - expected) / Math.abs(expected)).toBeLessThan(tol);
}

describe('单位换算测试基座 (7.4)', () => {
  it('U1: 10 mM, M=180.16 (葡萄糖) -> 1.8016 mg/mL; 1801.6 mg/L(µg/mL/ppm); 0.18016 %w/v', () => {
    const res = convertConcentration({
      value: 10,
      unit: 'mM',
      molarMass: 180.16,
    });
    expect(res.error).toBeUndefined();
    expectRelClose(res.raw!['mg/mL']!, 1.8016);
    expectRelClose(res.raw!['µg/mL']!, 1801.6);
    expectRelClose(res.raw!.ppm!, 1801.6);
    expectRelClose(res.raw!['%w/v']!, 0.18016);
    const ppmItem = res.primary.find((p) => p.unit === 'ppm');
    expect(ppmItem?.note).toBe(PPM_ASSUMPTION_NOTE);
  });

  it('U2: 1 mg/mL, M=58.44 (NaCl) -> 17.11 mM', () => {
    const res = convertConcentration({
      value: 1,
      unit: 'mg/mL',
      molarMass: 58.44,
    });
    expect(res.error).toBeUndefined();
    expectRelClose(res.raw!.mM!, 17.11);
    expect(res.primary.find((p) => p.unit === 'mM')?.value).toBe('17.11');
  });

  it('U3: 0.9 %w/v, M=58.44 -> 9 mg/mL; 154.0 mM', () => {
    const res = convertConcentration({
      value: 0.9,
      unit: '%w/v',
      molarMass: 58.44,
    });
    expect(res.error).toBeUndefined();
    expect(res.raw?.['mg/mL']).toBeCloseTo(9, 6);
    expectRelClose(res.raw!.mM!, 154.0);
    expect(res.primary.find((p) => p.unit === 'mg/mL')?.value).toBe('9');
    expect(res.primary.find((p) => p.unit === 'mM')?.value).toBe('154');
  });

  it('U4: 100 ppm -> ≈100 mg/L(µg/mL) = 0.1 g/L，且步骤/标注含稀水溶液假设', () => {
    const res = convertConcentration({
      value: 100,
      unit: 'ppm',
    });
    expect(res.error).toBeUndefined();
    expect(res.raw?.['g/L']).toBeCloseTo(0.1, 6);
    expect(res.raw?.['µg/mL']).toBeCloseTo(100, 6);
    expect(res.steps.some((s) => s.text.includes(PPM_ASSUMPTION_NOTE))).toBe(true);
  });

  it('U5: 未填 M 时输入 10 mM -> 只显示 M/µM/nM 同族换算 + 提示填写 M', () => {
    const res = convertConcentration({
      value: 10,
      unit: 'mM',
    });
    expect(res.error).toBeUndefined();
    expect(res.warnings).toContain(MISSING_MOLAR_MASS_HINT);
    expect(res.primary.map((p) => p.unit)).toEqual(['M', 'µM', 'nM']);
    expect(res.raw?.['mg/mL']).toBeUndefined();
  });

  it('质量 ↔ 物质的量与稀释倍数 ↔ 比例卡片覆盖', () => {
    const m2n = convertMassAmount({
      direction: 'massToAmount',
      value: 58.44,
      unit: 'mg',
      molarMass: 58.44,
    });
    expect(m2n.raw?.mmol).toBeCloseTo(1, 6);

    const n2m = convertMassAmount({
      direction: 'amountToMass',
      value: 2,
      unit: 'mmol',
      molarMass: 58.44,
    });
    expect(n2m.raw?.mg).toBeCloseTo(116.88, 4);

    const ratio = convertDilutionFactorRatio({ mode: 'fromFactor', value: 5 });
    expect(ratio.raw?.ratioText).toBe('1:4');
  });

  it('校验错误例与边界例：摩尔质量为 0、负值输入、稀释倍数 1×（原液不加稀释液）', () => {
    expect(
      convertConcentration({ value: 10, unit: 'mM', molarMass: 0 }).error,
    ).toBe(DIVIDE_BY_ZERO_ERROR);

    expect(
      convertMassAmount({
        direction: 'massToAmount',
        value: -1,
        unit: 'g',
        molarMass: 58.44,
      }).error,
    ).toBeDefined();

    const oneFold = convertDilutionFactorRatio({ mode: 'fromFactor', value: 1 });
    expect(oneFold.error).toBeUndefined();
    expect(oneFold.raw?.diluentParts).toBe(0);
    expect(oneFold.raw?.ratioText).toBe('1:0');
  });
});
