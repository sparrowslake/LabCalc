import { describe, expect, it } from 'vitest';
import { BUFFER_PRESETS, BUFFER_RANGE_WARNING, calcBuffer } from '../core/buffer.ts';
import { DIVIDE_BY_ZERO_ERROR } from '../core/units.ts';

function expectRelClose(actual: number, expected: number, tol = 1e-3): void {
  expect(Math.abs(actual - expected) / Math.abs(expected)).toBeLessThan(tol);
}

describe('缓冲液测试基座 (7.3)', () => {
  const acetate = BUFFER_PRESETS.find((p) => p.id === 'acetate')!;
  const tris = BUFFER_PRESETS.find((p) => p.id === 'tris')!;

  it('Buf1: 醋酸盐, pH 5.0, C=0.1 M, V=100 mL -> r=1.738, n_酸=3.653 mmol, n_碱=6.347 mmol, 冰醋酸≈209.8 µL, 醋酸钠≈520.7 mg', () => {
    const res = calcBuffer({
      pH: 5.0,
      pKa: acetate.pKa,
      totalConc: { value: 0.1, unit: 'M' },
      volume: { value: 100, unit: 'mL' },
      acid: acetate.acid,
      base: acetate.base,
    });
    expect(res.error).toBeUndefined();
    expect(res.warnings).toEqual([]);
    expectRelClose(res.raw!.ratioBaseToAcid, 1.738);
    expectRelClose(res.raw!.acid.nMmol, 3.653);
    expectRelClose(res.raw!.base.nMmol, 6.347);
    expectRelClose(res.raw!.acid.volumeUl!, 209.8);
    expectRelClose(res.raw!.base.massMg!, 520.7);
  });

  it('Buf2: Tris, pH 7.5, C=0.1 M, V=100 mL -> r=0.2754, Tris-HCl≈1.2357 g, Tris 碱≈0.2616 g', () => {
    const res = calcBuffer({
      pH: 7.5,
      pKa: tris.pKa,
      totalConc: { value: 0.1, unit: 'M' },
      volume: { value: 100, unit: 'mL' },
      acid: tris.acid,
      base: tris.base,
    });
    expect(res.error).toBeUndefined();
    expectRelClose(res.raw!.ratioBaseToAcid, 0.2754);
    expectRelClose(res.raw!.acid.massG!, 1.2357);
    expectRelClose(res.raw!.base.massG!, 0.2616);
  });

  it('Buf3: 醋酸盐, pH 6.0 -> 触发「偏离 pKa 超过 1」警告', () => {
    const res = calcBuffer({
      pH: 6.0,
      pKa: acetate.pKa,
      totalConc: { value: 100, unit: 'mM' },
      volume: { value: 100, unit: 'mL' },
      acid: acetate.acid,
      base: acetate.base,
    });
    expect(res.error).toBeUndefined();
    expect(res.warnings).toContain(BUFFER_RANGE_WARNING);
  });

  it('校验错误例：液体组分密度为 0 或负体积', () => {
    const zeroDensity = calcBuffer({
      pH: 5.0,
      pKa: 4.76,
      totalConc: { value: 100, unit: 'mM' },
      volume: { value: 100, unit: 'mL' },
      acid: { ...acetate.acid, densityGPerMl: 0 },
      base: acetate.base,
    });
    expect(zeroDensity.error).toBe(DIVIDE_BY_ZERO_ERROR);

    const negVol = calcBuffer({
      pH: 7.4,
      pKa: 7.2,
      totalConc: { value: 50, unit: 'mM' },
      volume: { value: -100, unit: 'mL' },
      acid: acetate.acid,
      base: acetate.base,
    });
    expect(negVol.error).toBeDefined();
  });

  it('边界例：pH === pKa 时酸碱摩尔比恰为 1:1，临界偏离 |pH - pKa| === 1 不触发超限警告', () => {
    const equalRes = calcBuffer({
      pH: 7.2,
      pKa: 7.2,
      totalConc: { value: 100, unit: 'mM' },
      volume: { value: 100, unit: 'mL' },
      acid: tris.acid,
      base: tris.base,
    });
    expect(equalRes.raw?.ratioBaseToAcid).toBeCloseTo(1, 8);
    expect(equalRes.raw?.acid.nMmol).toBeCloseTo(5, 8);
    expect(equalRes.raw?.base.nMmol).toBeCloseTo(5, 8);

    const edgeRes = calcBuffer({
      pH: 8.2,
      pKa: 7.2,
      totalConc: { value: 100, unit: 'mM' },
      volume: { value: 100, unit: 'mL' },
      acid: tris.acid,
      base: tris.base,
    });
    expect(edgeRes.warnings).not.toContain(BUFFER_RANGE_WARNING);
  });
});
