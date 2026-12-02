import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  calcPlateNumber,
  calcResolution,
  calcRetentionFactor,
  calcTailingFactor,
  RETENTION_TIME_ORDER_ERROR,
  TAILING_FACTOR_USP_HINT,
} from '../core/chromatography.ts';
import { DIVIDE_BY_ZERO_ERROR } from '../core/units.ts';

function expectRelClose(actual: number, expected: number, tol = 1e-3): void {
  expect(Math.abs(actual - expected) / Math.abs(expected)).toBeLessThan(tol);
}

describe('色谱参数测试基座 (7.5)', () => {
  it('C1: tR=5.0 min, W=0.20 min, 基线公式 -> N=10000', () => {
    const res = calcPlateNumber({
      method: 'baseline',
      tR: 5.0,
      width: 0.2,
      timeUnit: 'min',
    });
    expect(res.error).toBeUndefined();
    expect(res.raw?.n).toBeCloseTo(10000, 5);
    expect(res.primary[0]?.value).toBe('10000');
  });

  it('C2: tR=5.0 min, W½=0.2 min, 半高公式 N = 5.54 × (tR/W½)² -> N=3462.5 (fmt: "3463")', () => {
    // 注：规格 6.5 节标准药典半高公式为 N = 5.54 × (tR/W½)²，代入 5.0 与 0.2 精确值为 5.54 × 625 = 3462.5（经与用户确认修正 7.5 表中手算笔误 1385）
    const res = calcPlateNumber({
      method: 'halfHeight',
      tR: 5.0,
      width: 0.2,
      timeUnit: 'min',
    });
    expect(res.error).toBeUndefined();
    expect(res.raw?.n).toBeCloseTo(3462.5, 5);
    expect(res.primary[0]?.value).toBe('3463');
  });

  it('C3: t₁=4.0, t₂=5.0, w₁=0.20, w₂=0.25 (min) -> Rs=4.444, 判定「合格」', () => {
    const res = calcResolution({
      method: 'baseline',
      t1: 4.0,
      t2: 5.0,
      w1: 0.2,
      w2: 0.25,
      timeUnit: 'min',
    });
    expect(res.error).toBeUndefined();
    expectRelClose(res.raw!.rs, 4.444);
    expect(res.primary[0]?.value).toBe('4.444');
    expect(res.raw?.verdict).toBe('合格');
  });

  it('C4: A=0.10, B=0.15 -> T=1.25 且含药典范围提示', () => {
    const res = calcTailingFactor({
      a: 0.1,
      b: 0.15,
      timeUnit: 'min',
    });
    expect(res.error).toBeUndefined();
    expect(res.raw?.t).toBeCloseTo(1.25, 6);
    expect(res.primary[0]?.value).toBe('1.25');
    expect(res.primary[0]?.note).toBe(TAILING_FACTOR_USP_HINT);
  });

  it('C5: tR=5.0, t0=1.0 -> k=4', () => {
    const res = calcRetentionFactor({
      tR: 5.0,
      t0: 1.0,
      timeUnit: 'min',
    });
    expect(res.error).toBeUndefined();
    expect(res.raw?.k).toBeCloseTo(4, 6);
    expect(res.primary[0]?.value).toBe('4');
  });

  it('校验错误例：t0 >= tR 错误、峰宽除数为 0、t₂ <= t₁', () => {
    expect(
      calcRetentionFactor({ tR: 1.0, t0: 1.0, timeUnit: 'min' }).error,
    ).toBe(RETENTION_TIME_ORDER_ERROR);
    expect(
      calcRetentionFactor({ tR: 0.8, t0: 1.2, timeUnit: 'min' }).error,
    ).toBe(RETENTION_TIME_ORDER_ERROR);
    expect(
      calcPlateNumber({ method: 'baseline', tR: 5, width: 0, timeUnit: 'min' }).error,
    ).toBe(DIVIDE_BY_ZERO_ERROR);
    expect(
      calcTailingFactor({ a: 0, b: 0.15, timeUnit: 's' }).error,
    ).toBe(DIVIDE_BY_ZERO_ERROR);
    expect(
      calcResolution({ method: 'baseline', t1: 5, t2: 4, w1: 0.2, w2: 0.2, timeUnit: 'min' })
        .error,
    ).toBeDefined();
  });

  it('边界例：分离度临界点 Rs=1.5「合格」、Rs=1.2「部分分离」、Rs<1.0「不合格」', () => {
    const qualified = calcResolution({
      method: 'baseline',
      t1: 4,
      t2: 4.75,
      w1: 0.5,
      w2: 0.5,
      timeUnit: 's',
    });
    expect(qualified.raw?.rs).toBeCloseTo(1.5, 6);
    expect(qualified.raw?.verdict).toBe('合格');

    const partial = calcResolution({
      method: 'halfHeight',
      t1: 4,
      t2: 5,
      w1: 0.5,
      w2: 0.5,
      timeUnit: 's',
    });
    expect(partial.raw?.rs).toBeCloseTo(1.18, 6);
    expect(partial.raw?.verdict).toBe('部分分离');

    const failed = calcResolution({
      method: 'baseline',
      t1: 4,
      t2: 4.2,
      w1: 0.5,
      w2: 0.5,
      timeUnit: 's',
    });
    expect(failed.raw?.rs).toBeCloseTo(0.4, 6);
    expect(failed.raw?.verdict).toBe('不合格');
  });

  it('架构守卫 (10): src/core/ 所有文件均无浏览器宿主全局引用', () => {
    const currentDir = dirname(fileURLToPath(import.meta.url));
    const coreDir = join(currentDir, '..', 'core');
    const files = readdirSync(coreDir).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThanOrEqual(8);
    for (const file of files) {
      const content = readFileSync(join(coreDir, file), 'utf-8');
      expect(content).not.toMatch(/\b(window|document|HTMLElement|navigator|localStorage)\b/);
      expect(content).not.toMatch(/\bDOM\b/);
    }
  });
});
