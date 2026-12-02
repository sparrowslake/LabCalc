import { describe, expect, it } from 'vitest';
import { calcHydrateMolarMass } from '../core/compounds.ts';
import { calcConcToMass, calcLiquidReagent, calcMassToConc } from '../core/solution.ts';
import { DIVIDE_BY_ZERO_ERROR } from '../core/units.ts';

function expectRelClose(actual: number, expected: number, tol = 1e-3): void {
  expect(Math.abs(actual - expected) / Math.abs(expected)).toBeLessThan(tol);
}

describe('溶液配制测试基座 (7.1)', () => {
  it('A1: m=5.844 g, V=1 L, M=58.44 (NaCl), 纯度 100 -> 0.1 M = 100 mM; 5.844 mg/mL; 0.5844 %w/v', () => {
    const res = calcMassToConc({
      mass: { value: 5.844, unit: 'g' },
      volume: { value: 1, unit: 'L' },
      molarMass: 58.44,
      purityPercent: 100,
    });
    expect(res.error).toBeUndefined();
    expect(res.raw?.concM).toBeCloseTo(0.1, 6);
    expect(res.raw?.concMM).toBeCloseTo(100, 5);
    expect(res.raw?.mgPerMl).toBeCloseTo(5.844, 5);
    expect(res.raw?.percentWV).toBeCloseTo(0.5844, 5);
    expect(res.primary.map((p) => `${p.value} ${p.unit}`)).toEqual([
      '0.1 M',
      '100 mM',
      '5.844 mg/mL',
      '0.5844 %w/v',
    ]);
  });

  it('B1: c=10 mM, V=50 mL, M=58.44 -> m=0.02922 g = 29.22 mg，复制文本格式符合第 8 节', () => {
    const res = calcConcToMass({
      conc: { value: 10, unit: 'mM' },
      volume: { value: 50, unit: 'mL' },
      molarMass: 58.44,
    });
    expect(res.error).toBeUndefined();
    expect(res.raw?.massG).toBeCloseTo(0.02922, 6);
    expect(res.raw?.massMg).toBeCloseTo(29.22, 4);
    expect(res.primary[0]?.value).toBe('0.02922');
    expect(res.primary[1]?.value).toBe('29.22');
    expect(res.copyText).toContain('【溶液配制 · 目标浓度求质量】');
    expect(res.copyText).toContain('公式: m = c × V × M');
    expect(res.copyText).toContain('结果: 0.02922 g（29.22 mg）');
  });

  it('B2: c=10 mM, V=50 mL, M=58.44, 纯度 98% -> m_weighed=0.02982 g', () => {
    const res = calcConcToMass({
      conc: { value: 10, unit: 'mM' },
      volume: { value: 50, unit: 'mL' },
      molarMass: 58.44,
      purityPercent: 98,
    });
    expect(res.error).toBeUndefined();
    expectRelClose(res.raw!.massG, 0.02982);
    expect(res.primary[0]?.value).toBe('0.02982');
  });

  it('C1: c=1 M, V=1 L, HCl M=36.46, 纯度 37%, ρ=1.19 g/mL -> V=82.81 mL', () => {
    const res = calcLiquidReagent({
      conc: { value: 1, unit: 'M' },
      volume: { value: 1, unit: 'L' },
      molarMass: 36.46,
      purityPercent: 37,
      densityGPerMl: 1.19,
    });
    expect(res.error).toBeUndefined();
    expectRelClose(res.raw!.volumeMl, 82.81);
    expect(res.primary[0]?.value).toBe('82.81');
    expect(res.primary[0]?.unit).toBe('mL');
  });

  it('水合物: c=0.1 M, V=100 mL, CaCl₂·2H₂O (M=110.98+2×18.015=147.01) -> m=1.4701 g', () => {
    const mHydrate = calcHydrateMolarMass(110.98, 2);
    expect(mHydrate).toBeCloseTo(147.01, 5);
    const res = calcConcToMass({
      conc: { value: 0.1, unit: 'M' },
      volume: { value: 100, unit: 'mL' },
      molarMass: mHydrate,
    });
    expect(res.error).toBeUndefined();
    expect(res.raw?.massG).toBeCloseTo(1.4701, 5);
    expectRelClose(Number(res.primary[0]?.value), 1.4701);
  });

  it('校验错误例：除数为 0、负值、纯度超上限', () => {
    expect(
      calcMassToConc({
        mass: { value: 1, unit: 'g' },
        volume: { value: 0, unit: 'L' },
        molarMass: 58.44,
      }).error,
    ).toBe(DIVIDE_BY_ZERO_ERROR);

    expect(
      calcLiquidReagent({
        conc: { value: 1, unit: 'M' },
        volume: { value: 1, unit: 'L' },
        molarMass: 36.46,
        purityPercent: 37,
        densityGPerMl: 0,
      }).error,
    ).toBe(DIVIDE_BY_ZERO_ERROR);

    expect(
      calcConcToMass({
        conc: { value: -5, unit: 'mM' },
        volume: { value: 50, unit: 'mL' },
        molarMass: 58.44,
      }).error,
    ).toBeDefined();

    expect(
      calcConcToMass({
        conc: { value: 10, unit: 'mM' },
        volume: { value: 50, unit: 'mL' },
        molarMass: 58.44,
        purityPercent: 105,
      }).error,
    ).toBe('纯度不能超过 100%');
  });

  it('边界例：极低纳摩尔浓度科学计数法输出 + 液体原液超体积警告', () => {
    const nanoRes = calcConcToMass({
      conc: { value: 1, unit: 'nM' },
      volume: { value: 1, unit: 'mL' },
      molarMass: 100,
    });
    expect(nanoRes.error).toBeUndefined();
    expect(nanoRes.primary[0]?.value).toBe('1.000e-10');

    const warnRes = calcLiquidReagent({
      conc: { value: 15, unit: 'M' },
      volume: { value: 100, unit: 'mL' },
      molarMass: 36.46,
      purityPercent: 37,
      densityGPerMl: 1.19,
    });
    expect(warnRes.warnings.length).toBeGreaterThan(0);
  });
});
