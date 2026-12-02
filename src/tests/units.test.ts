import { describe, expect, it } from 'vitest';
import {
  calcHydrateMolarMass,
  findCompoundById,
  WATER_MOLAR_MASS,
} from '../core/compounds.ts';
import {
  convertUnit,
  fmt,
  fromSI,
  massConcToMolarConcSI,
  molarConcToMassConcSI,
  parsePositiveNumber,
  parseRawNumber,
  toSI,
} from '../core/units.ts';

describe('units & fmt() 规格测试 (5.1, 5.2, 5.4)', () => {
  it('fmt() 处理非有限数与零', () => {
    expect(fmt(NaN)).toBe('—');
    expect(fmt(Infinity)).toBe('—');
    expect(fmt(-Infinity)).toBe('—');
    expect(fmt(0)).toBe('0');
    expect(fmt(-0)).toBe('0');
  });

  it('fmt() 科学计数法阈值 |x| < 1e-3 或 |x| >= 1e5', () => {
    expect(fmt(0.0005)).toBe('5.000e-4');
    expect(fmt(-0.0005)).toBe('-5.000e-4');
    expect(fmt(9.999e-4)).toBe('9.999e-4');
    expect(fmt(1e-3)).toBe('0.001');
    expect(fmt(1e5)).toBe('1.000e+5');
    expect(fmt(-250000)).toBe('-2.500e+5');
  });

  it('fmt() 整数且 |x| < 1e5 直接输出整数字符串', () => {
    expect(fmt(4)).toBe('4');
    expect(fmt(100)).toBe('100');
    expect(fmt(1385)).toBe('1385');
    expect(fmt(9900)).toBe('9900');
    expect(fmt(10000)).toBe('10000');
    expect(fmt(99999)).toBe('99999');
  });

  it('fmt() 一般数值保留 4 位有效数字并去除多余末尾 0', () => {
    expect(fmt(1.23568)).toBe('1.236');
    expect(fmt(29.2199)).toBe('29.22');
    expect(fmt(0.02922)).toBe('0.02922');
    expect(fmt(82.80717)).toBe('82.81');
    expect(fmt(4.444444)).toBe('4.444');
    expect(fmt(1.25)).toBe('1.25');
  });

  it('同量纲单位换算到 SI 与互转', () => {
    expect(toSI({ value: 500, unit: 'mg' })).toBeCloseTo(0.5, 8);
    expect(toSI({ value: 250, unit: 'µg' })).toBeCloseTo(2.5e-4, 10);
    expect(toSI({ value: 50, unit: 'mL' })).toBeCloseTo(0.05, 8);
    expect(toSI({ value: 200, unit: 'µL' })).toBeCloseTo(2e-4, 10);
    expect(toSI({ value: 10, unit: 'mM' })).toBeCloseTo(0.01, 8);
    expect(toSI({ value: 500, unit: 'nM' })).toBeCloseTo(5e-7, 12);
    expect(toSI({ value: 0.9, unit: '%w/v' })).toBeCloseTo(9, 8);
    expect(toSI({ value: 100, unit: 'ppm' })).toBeCloseTo(0.1, 8);
    expect(toSI({ value: 5, unit: 'min' })).toBe(300);
    expect(fromSI(0.02922, 'mg')).toBeCloseTo(29.22, 6);
    expect(convertUnit(1, 'mg/mL', 'g/L')).toBe(1);
    expect(convertUnit(1, '%w/v', 'mg/mL')).toBe(10);
  });

  it('跨量纲换算与异常阻断', () => {
    expect(molarConcToMassConcSI(0.01, 180.16)).toBeCloseTo(1.8016, 6);
    expect(massConcToMolarConcSI(1, 58.44)).toBeCloseTo(0.01711157, 6);
    expect(() => convertUnit(1, 'g', 'mL')).toThrow();
  });

  it('水合物分子量计算符合 M_hydrate = M_anhydrous + n × 18.015', () => {
    expect(WATER_MOLAR_MASS).toBe(18.015);
    const cacl2 = findCompoundById('cacl2');
    expect(cacl2?.anhydrousM).toBe(110.98);
    expect(calcHydrateMolarMass(110.98, 2)).toBeCloseTo(147.01, 6);
    expect(() => calcHydrateMolarMass(110.98, -1)).toThrow();
    expect(() => calcHydrateMolarMass(110.98, 13)).toThrow();
  });

  it('数字输入解析支持科学计数法并拦截非法字符串', () => {
    expect(parseRawNumber('  ')).toEqual({ status: 'empty' });
    expect(parseRawNumber('1e-3')).toEqual({ status: 'ok', value: 0.001 });
    expect(parseRawNumber('12abc').status).toBe('error');
    expect(parsePositiveNumber('-5').status).toBe('error');
    expect(parsePositiveNumber('0', true)).toEqual({
      status: 'error',
      message: '除数不能为 0，请检查输入',
    });
  });
});
