import { buildCopyText, makeSteps } from './format.ts';
import {
  DIVIDE_BY_ZERO_ERROR,
  errorResult,
  fmt,
  POSITIVE_NUMBER_ERROR,
  toSI,
  type CalcResult,
  type TimeUnit,
} from './units.ts';

export type PeakWidthMethod = 'baseline' | 'halfHeight';
export type ResolutionVerdict = '合格' | '部分分离' | '不合格';

export const TAILING_FACTOR_USP_HINT = '药典接受范围视具体品种而定，常见 0.8–1.2';
export const RETENTION_TIME_ORDER_ERROR = '保留时间应大于死时间';

export interface PlateNumberInput {
  method: PeakWidthMethod;
  tR: number;
  width: number;
  timeUnit: TimeUnit;
}

export interface PlateNumberResult extends CalcResult {
  raw?: {
    n: number;
    tRSeconds: number;
    widthSeconds: number;
  };
}

/**
 * 6.5.1 理论塔板数 N
 * - 基线峰宽 W：N = 16 × (tR / W)²
 * - 半高峰宽 W½：N = 5.54 × (tR / W½)²
 */
export function calcPlateNumber(input: PlateNumberInput): PlateNumberResult {
  if (input.width === 0) {
    return errorResult(DIVIDE_BY_ZERO_ERROR);
  }
  if (
    !Number.isFinite(input.tR) ||
    input.tR <= 0 ||
    !Number.isFinite(input.width) ||
    input.width <= 0
  ) {
    return errorResult(POSITIVE_NUMBER_ERROR);
  }

  const tRSeconds = toSI({ value: input.tR, unit: input.timeUnit });
  const widthSeconds = toSI({ value: input.width, unit: input.timeUnit });
  const coeff = input.method === 'baseline' ? 16 : 5.54;
  const widthSymbol = input.method === 'baseline' ? 'W' : 'W½';
  const n = coeff * Math.pow(tRSeconds / widthSeconds, 2);

  const stepLines: string[] = [];
  if (input.timeUnit === 'min') {
    stepLines.push(
      `时间换算为秒：tR = ${fmt(input.tR)} min = ${fmt(tRSeconds)} s，${widthSymbol} = ${fmt(input.width)} min = ${fmt(widthSeconds)} s`,
    );
  }
  stepLines.push(
    `理论塔板数 N = ${coeff} × (tR / ${widthSymbol})² = ${coeff} × (${fmt(tRSeconds)} / ${fmt(widthSeconds)})² = ${fmt(n)}`,
  );

  const copyText = buildCopyText({
    title: `色谱参数 · 理论塔板数（${input.method === 'baseline' ? '基线峰宽法' : '半高峰宽法'}）`,
    formula: `N = ${coeff} × (tR / ${widthSymbol})²`,
    substitution: `${coeff} × (${fmt(tRSeconds)} s / ${fmt(widthSeconds)} s)²`,
    result: `N = ${fmt(n)}`,
  });

  return {
    primary: [{ label: '理论塔板数 N', value: fmt(n), unit: '' }],
    steps: makeSteps(stepLines),
    warnings: [],
    copyText,
    raw: { n, tRSeconds, widthSeconds },
  };
}

export interface ResolutionInput {
  method: PeakWidthMethod;
  t1: number;
  t2: number;
  w1: number;
  w2: number;
  timeUnit: TimeUnit;
}

export interface ResolutionResult extends CalcResult {
  raw?: {
    rs: number;
    verdict: ResolutionVerdict;
  };
}

/**
 * 6.5.2 分离度 Rs
 * - 基线峰宽：Rs = 2(t₂ − t₁) / (w₁ + w₂)
 * - 半高峰宽：Rs = 1.18(t₂ − t₁) / (w½₁ + w½₂)
 */
export function calcResolution(input: ResolutionInput): ResolutionResult {
  if (
    !Number.isFinite(input.t1) ||
    !Number.isFinite(input.t2) ||
    !Number.isFinite(input.w1) ||
    !Number.isFinite(input.w2)
  ) {
    return errorResult(POSITIVE_NUMBER_ERROR);
  }
  if (input.w1 + input.w2 === 0) {
    return errorResult(DIVIDE_BY_ZERO_ERROR);
  }
  if (input.t1 <= 0 || input.t2 <= 0 || input.w1 <= 0 || input.w2 <= 0) {
    return errorResult(POSITIVE_NUMBER_ERROR);
  }
  if (input.t2 <= input.t1) {
    return errorResult('后一峰保留时间 t₂ 应大于前一峰 t₁');
  }

  const t1S = toSI({ value: input.t1, unit: input.timeUnit });
  const t2S = toSI({ value: input.t2, unit: input.timeUnit });
  const w1S = toSI({ value: input.w1, unit: input.timeUnit });
  const w2S = toSI({ value: input.w2, unit: input.timeUnit });

  const coeff = input.method === 'baseline' ? 2 : 1.18;
  const wSym1 = input.method === 'baseline' ? 'w₁' : 'w½₁';
  const wSym2 = input.method === 'baseline' ? 'w₂' : 'w½₂';
  const rs = (coeff * (t2S - t1S)) / (w1S + w2S);

  let verdict: ResolutionVerdict;
  if (rs >= 1.5) {
    verdict = '合格';
  } else if (rs >= 1.0) {
    verdict = '部分分离';
  } else {
    verdict = '不合格';
  }

  const stepLines: string[] = [];
  if (input.timeUnit === 'min') {
    stepLines.push(
      `时间换算为秒：t₁ = ${fmt(t1S)} s，t₂ = ${fmt(t2S)} s，${wSym1} = ${fmt(w1S)} s，${wSym2} = ${fmt(w2S)} s`,
    );
  }
  stepLines.push(
    `Rs = ${coeff} × (t₂ − t₁) / (${wSym1} + ${wSym2}) = ${coeff} × (${fmt(t2S)} − ${fmt(t1S)}) / (${fmt(w1S)} + ${fmt(w2S)}) = ${fmt(rs)}（${verdict}）`,
  );

  const copyText = buildCopyText({
    title: `色谱参数 · 分离度（${input.method === 'baseline' ? '基线峰宽法' : '半高峰宽法'}）`,
    formula: `Rs = ${coeff}(t₂ − t₁) / (${wSym1} + ${wSym2})`,
    substitution: `${coeff} × (${fmt(t2S)} s − ${fmt(t1S)} s) / (${fmt(w1S)} s + ${fmt(w2S)} s)`,
    result: `Rs = ${fmt(rs)}（${verdict}）`,
  });

  return {
    primary: [
      { label: '分离度 Rs', value: fmt(rs), unit: '' },
      { label: '分离判定', value: verdict, unit: '' },
    ],
    steps: makeSteps(stepLines),
    warnings: [],
    copyText,
    raw: { rs, verdict },
  };
}

export interface TailingFactorInput {
  a: number;
  b: number;
  timeUnit: TimeUnit;
}

export interface TailingFactorResult extends CalcResult {
  raw?: {
    t: number;
  };
}

/**
 * 6.5.3 拖尾因子 T（USP）：T = (A + B) / (2A)
 */
export function calcTailingFactor(input: TailingFactorInput): TailingFactorResult {
  if (input.a === 0) {
    return errorResult(DIVIDE_BY_ZERO_ERROR);
  }
  if (!Number.isFinite(input.a) || input.a <= 0 || !Number.isFinite(input.b) || input.b <= 0) {
    return errorResult(POSITIVE_NUMBER_ERROR);
  }

  const aS = toSI({ value: input.a, unit: input.timeUnit });
  const bS = toSI({ value: input.b, unit: input.timeUnit });
  const t = (aS + bS) / (2 * aS);

  const stepLines: string[] = [];
  if (input.timeUnit === 'min') {
    stepLines.push(`换算为秒：A = ${fmt(aS)} s，B = ${fmt(bS)} s`);
  }
  stepLines.push(`T = (A + B) / (2A) = (${fmt(aS)} + ${fmt(bS)}) / (2 × ${fmt(aS)}) = ${fmt(t)}`);

  const copyText = buildCopyText({
    title: '色谱参数 · 拖尾因子 T (USP)',
    formula: 'T = (A + B) / (2A)',
    substitution: `(${fmt(aS)} s + ${fmt(bS)} s) / (2 × ${fmt(aS)} s)`,
    result: `T = ${fmt(t)}（${TAILING_FACTOR_USP_HINT}）`,
  });

  return {
    primary: [
      {
        label: '拖尾因子 T',
        value: fmt(t),
        unit: '',
        note: TAILING_FACTOR_USP_HINT,
      },
    ],
    steps: makeSteps(stepLines),
    warnings: [],
    copyText,
    raw: { t },
  };
}

export interface RetentionFactorInput {
  tR: number;
  t0: number;
  timeUnit: TimeUnit;
}

export interface RetentionFactorResult extends CalcResult {
  raw?: {
    k: number;
  };
}

/**
 * 6.5.4 保留因子 k = (tR − t0) / t0
 */
export function calcRetentionFactor(input: RetentionFactorInput): RetentionFactorResult {
  if (input.t0 === 0) {
    return errorResult(DIVIDE_BY_ZERO_ERROR);
  }
  if (!Number.isFinite(input.tR) || input.tR <= 0 || !Number.isFinite(input.t0) || input.t0 <= 0) {
    return errorResult(POSITIVE_NUMBER_ERROR);
  }
  if (input.t0 >= input.tR) {
    return errorResult(RETENTION_TIME_ORDER_ERROR);
  }

  const tRS = toSI({ value: input.tR, unit: input.timeUnit });
  const t0S = toSI({ value: input.t0, unit: input.timeUnit });
  const k = (tRS - t0S) / t0S;

  const stepLines: string[] = [];
  if (input.timeUnit === 'min') {
    stepLines.push(`换算为秒：tR = ${fmt(tRS)} s，t₀ = ${fmt(t0S)} s`);
  }
  stepLines.push(`k = (tR − t₀) / t₀ = (${fmt(tRS)} − ${fmt(t0S)}) / ${fmt(t0S)} = ${fmt(k)}`);

  const copyText = buildCopyText({
    title: '色谱参数 · 保留因子 k',
    formula: 'k = (tR − t₀) / t₀',
    substitution: `(${fmt(tRS)} s − ${fmt(t0S)} s) / ${fmt(t0S)} s`,
    result: `k = ${fmt(k)}`,
  });

  return {
    primary: [{ label: '保留因子 k', value: fmt(k), unit: '' }],
    steps: makeSteps(stepLines),
    warnings: [],
    copyText,
    raw: { k },
  };
}
