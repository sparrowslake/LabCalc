import { describe, expect, it } from 'vitest';
import {
  calcDilutionRatio,
  calcSerialDilution,
  calcSingleDilution,
  parseRatioDiluentParts,
} from '../core/dilution.ts';
import { DIVIDE_BY_ZERO_ERROR } from '../core/units.ts';

describe('稀释与标准曲线测试基座 (7.2)', () => {
  it('D1: C₁=1 M, C₂=0.1 M, V₂=100 mL, 求 V₁ -> V₁=10 mL, 稀释液 90 mL', () => {
    const res = calcSingleDilution({
      solveFor: 'V1',
      c1: { value: 1, unit: 'M' },
      c2: { value: 0.1, unit: 'M' },
      v2: { value: 100, unit: 'mL' },
    });
    expect(res.error).toBeUndefined();
    expect(res.raw?.solvedValue).toBeCloseTo(10, 6);
    expect(res.raw?.diluentVolume).toBeCloseTo(90, 6);
    expect(res.primary[0]?.value).toBe('10');
    expect(res.primary[1]?.value).toBe('90');
  });

  it('D2: 储备 10 mM, 终体积 10 mL, 目标 [0.1, 0.5, 1, 2, 5] mM -> 移液与稀释液体积及 TSV', () => {
    const res = calcSerialDilution({
      stockConcMm: 10,
      finalVolMl: 10,
      targetsRaw: '0.1, 0.5, 1, 2, 5',
    });
    expect(res.error).toBeUndefined();
    expect(res.warnings).toEqual([]);
    expect(res.rows.map((r) => r.stockVolUl)).toEqual([100, 500, 1000, 2000, 5000]);
    expect(res.rows.map((r) => r.diluentVolUl)).toEqual([9900, 9500, 9000, 8000, 5000]);
    expect(res.tsv.split('\n')[0]).toBe(
      '管号\t目标浓度(mM)\t移液体积(µL)\t稀释液体积(µL)\t稀释倍数',
    );
    expect(res.tsv.split('\n')[1]).toBe('1\t0.1\t100\t9900\t100');
  });

  it('D3: 储备 10 mM, 终体积 1 mL, 目标 0.05 mM -> V_stock=5 µL, 触发 <10 µL 警告', () => {
    const res = calcSerialDilution({
      stockConcMm: 10,
      finalVolMl: 1,
      targetsRaw: '5e-2',
    });
    expect(res.error).toBeUndefined();
    expect(res.rows[0]?.stockVolUl).toBeCloseTo(5, 6);
    expect(res.warnings.length).toBe(1);
    expect(res.warnings[0]).toContain('小于 10 µL');
  });

  it('D4: 倍数 10× <-> 比例 1:9 双向换算', () => {
    const forward = calcDilutionRatio({ mode: 'fromFactor', value: 10 });
    expect(forward.error).toBeUndefined();
    expect(forward.raw?.diluentParts).toBe(9);
    expect(forward.raw?.ratioText).toBe('1:9');
    expect(forward.primary[2]?.value).toContain('1 份母液 + 9 份稀释液');

    const parsedRatio = parseRatioDiluentParts('1:9');
    expect(parsedRatio).toEqual({ status: 'ok', diluentParts: 9 });
    const backward = calcDilutionRatio({ mode: 'fromRatio', value: 9 });
    expect(backward.error).toBeUndefined();
    expect(backward.raw?.factor).toBe(10);
    expect(backward.primary[0]?.value).toBe('10');
  });

  it('校验错误例：除数为 0、非法目标列表与负浓度', () => {
    expect(
      calcSingleDilution({
        solveFor: 'V1',
        c1: { value: 0, unit: 'M' },
        c2: { value: 0.1, unit: 'M' },
        v2: { value: 100, unit: 'mL' },
      }).error,
    ).toBe(DIVIDE_BY_ZERO_ERROR);

    const badSerial = calcSerialDilution({
      stockConcMm: 10,
      finalVolMl: 1,
      targetsRaw: '0.1, -0.5, 1',
    });
    expect(badSerial.error).toBeDefined();
    expect(badSerial.rows).toEqual([]);

    const nanSerial = calcSerialDilution({
      stockConcMm: 10,
      finalVolMl: 1,
      targetsRaw: '0.1, abc',
    });
    expect(nanSerial.error).toBeDefined();
    expect(nanSerial.rows).toEqual([]);
  });

  it('边界例：目标浓度为 0 的空白管 V_stock=0、DF 显示「—」且不误报 <10 µL 警告', () => {
    const res = calcSerialDilution({
      stockConcMm: 10,
      finalVolMl: 1,
      targetsRaw: '0\n1\n10',
    });
    expect(res.error).toBeUndefined();
    expect(res.warnings).toEqual([]);
    expect(res.rows[0]?.stockVolUl).toBe(0);
    expect(res.rows[0]?.dilutionFactorFormatted).toBe('—');
    expect(res.rows[2]?.diluentVolUl).toBe(0);
    expect(res.rows[2]?.dilutionFactorFormatted).toBe('1');
  });
});
