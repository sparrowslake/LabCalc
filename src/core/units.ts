export type MassUnit = 'g' | 'mg' | 'µg';
export type VolumeUnit = 'L' | 'mL' | 'µL';
export type AmountUnit = 'mol' | 'mmol' | 'µmol';
export type MolarConcUnit = 'M' | 'mM' | 'µM' | 'nM';
export type MassConcUnit = 'mg/mL' | 'µg/mL' | 'g/L' | '%w/v' | 'ppm';
export type TimeUnit = 's' | 'min';

export type Unit =
  | MassUnit
  | VolumeUnit
  | AmountUnit
  | MolarConcUnit
  | MassConcUnit
  | TimeUnit;

export type Dimension =
  | 'mass'
  | 'volume'
  | 'amount'
  | 'molarConc'
  | 'massConc'
  | 'time';

export interface Quantity {
  value: number;
  unit: Unit;
}

export interface PrimaryResultItem {
  label: string;
  value: string;
  unit: string;
  note?: string;
}

export interface StepItem {
  text: string;
}

export interface CalcResult {
  primary: PrimaryResultItem[];
  steps: StepItem[];
  warnings: string[];
  error?: string;
  copyText?: string;
}

export interface UnitMeta {
  dimension: Dimension;
  /** 换算到内部 SI 单位的乘法因子（质量 g、体积 L、物质的量 mol、摩尔浓度 mol/L、质量浓度 g/L、时间 s） */
  toSI: number;
  siUnitLabel: string;
}

export const UNIT_TABLE: Record<Unit, UnitMeta> = {
  // 质量 -> g
  g: { dimension: 'mass', toSI: 1, siUnitLabel: 'g' },
  mg: { dimension: 'mass', toSI: 1e-3, siUnitLabel: 'g' },
  'µg': { dimension: 'mass', toSI: 1e-6, siUnitLabel: 'g' },

  // 体积 -> L
  L: { dimension: 'volume', toSI: 1, siUnitLabel: 'L' },
  mL: { dimension: 'volume', toSI: 1e-3, siUnitLabel: 'L' },
  'µL': { dimension: 'volume', toSI: 1e-6, siUnitLabel: 'L' },

  // 物质的量 -> mol
  mol: { dimension: 'amount', toSI: 1, siUnitLabel: 'mol' },
  mmol: { dimension: 'amount', toSI: 1e-3, siUnitLabel: 'mol' },
  'µmol': { dimension: 'amount', toSI: 1e-6, siUnitLabel: 'mol' },

  // 摩尔浓度 -> mol/L
  M: { dimension: 'molarConc', toSI: 1, siUnitLabel: 'mol/L' },
  mM: { dimension: 'molarConc', toSI: 1e-3, siUnitLabel: 'mol/L' },
  'µM': { dimension: 'molarConc', toSI: 1e-6, siUnitLabel: 'mol/L' },
  nM: { dimension: 'molarConc', toSI: 1e-9, siUnitLabel: 'mol/L' },

  // 质量浓度 -> g/L
  'mg/mL': { dimension: 'massConc', toSI: 1, siUnitLabel: 'g/L' },
  'g/L': { dimension: 'massConc', toSI: 1, siUnitLabel: 'g/L' },
  'µg/mL': { dimension: 'massConc', toSI: 1e-3, siUnitLabel: 'g/L' },
  '%w/v': { dimension: 'massConc', toSI: 10, siUnitLabel: 'g/L' },
  ppm: { dimension: 'massConc', toSI: 1e-3, siUnitLabel: 'g/L' },

  // 时间 -> s
  s: { dimension: 'time', toSI: 1, siUnitLabel: 's' },
  min: { dimension: 'time', toSI: 60, siUnitLabel: 's' },
};

export const MASS_UNITS: readonly MassUnit[] = ['g', 'mg', 'µg'];
export const VOLUME_UNITS: readonly VolumeUnit[] = ['L', 'mL', 'µL'];
export const AMOUNT_UNITS: readonly AmountUnit[] = ['mol', 'mmol', 'µmol'];
export const MOLAR_CONC_UNITS: readonly MolarConcUnit[] = ['M', 'mM', 'µM', 'nM'];
export const MASS_CONC_UNITS: readonly MassConcUnit[] = ['mg/mL', 'µg/mL', 'g/L', '%w/v', 'ppm'];
export const ALL_CONC_UNITS: readonly (MolarConcUnit | MassConcUnit)[] = [
  ...MOLAR_CONC_UNITS,
  ...MASS_CONC_UNITS,
];
export const TIME_UNITS: readonly TimeUnit[] = ['min', 's'];

export const PPM_ASSUMPTION_NOTE = '按稀水溶液 ≈ 1 mg/L 处理';
export const DIVIDE_BY_ZERO_ERROR = '除数不能为 0，请检查输入';
export const POSITIVE_NUMBER_ERROR = '请输入大于 0 的数值';
export const NON_NEGATIVE_NUMBER_ERROR = '请输入不小于 0 的数值';
export const INVALID_NUMBER_ERROR = '请输入有效数字（支持如 0.05 或 1e-3）';

export function toSI(q: Quantity): number {
  return q.value * UNIT_TABLE[q.unit].toSI;
}

export function fromSI(siValue: number, targetUnit: Unit): number {
  return siValue / UNIT_TABLE[targetUnit].toSI;
}

export function convertUnit(value: number, from: Unit, to: Unit): number {
  const fromMeta = UNIT_TABLE[from];
  const toMeta = UNIT_TABLE[to];
  if (fromMeta.dimension !== toMeta.dimension) {
    throw new Error(`不同量纲单位不能直接换算: ${from} -> ${to}`);
  }
  if (from === to) return value;
  return (value * fromMeta.toSI) / toMeta.toSI;
}

/**
 * 跨量纲浓度换算：摩尔浓度(mol/L) <-> 质量浓度(g/L)
 * 质量浓度(g/L) = 摩尔浓度(mol/L) × M(g/mol)
 */
export function molarConcToMassConcSI(molPerL: number, molarMass: number): number {
  return molPerL * molarMass;
}

export function massConcToMolarConcSI(gPerL: number, molarMass: number): number {
  return gPerL / molarMass;
}

/**
 * 按开发规格 5.2 格式化数字：
 * - 非有限数：返回 "—"
 * - x === 0："0"
 * - |x| < 1e-3 或 |x| >= 1e5：x.toExponential(3)（如 5.000e-4）
 * - 整数且 |x| < 1e5：直接 String(x)
 * - 其他：x.toPrecision(4) 去掉末尾多余的 0 和小数点
 */
export function fmt(x: number): string {
  if (!Number.isFinite(x)) {
    return '—';
  }
  if (x === 0) {
    return '0';
  }
  const abs = Math.abs(x);
  if (abs < 1e-3 || abs >= 1e5) {
    return x.toExponential(3);
  }
  const rounded = Math.round(x);
  if (Number.isInteger(x) || Math.abs(x - rounded) <= 1e-11 * abs) {
    if (Math.abs(rounded) < 1e5) {
      return String(rounded === 0 ? 0 : rounded);
    }
  }
  const prec = x.toPrecision(4);
  if (prec.includes('e') || prec.includes('E')) {
    const numeric = Number(prec);
    if (Math.abs(numeric) >= 1e5) {
      return numeric.toExponential(3);
    }
    return String(numeric);
  }
  return prec.includes('.') ? prec.replace(/\.?0+$/, '') : prec;
}

const NUMBER_PATTERN = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

export type ParsedField =
  | { status: 'empty' }
  | { status: 'error'; message: string }
  | { status: 'ok'; value: number };

export function parseRawNumber(raw: string): ParsedField {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { status: 'empty' };
  }
  if (!NUMBER_PATTERN.test(trimmed)) {
    return { status: 'error', message: INVALID_NUMBER_ERROR };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return { status: 'error', message: INVALID_NUMBER_ERROR };
  }
  return { status: 'ok', value: num };
}

export function parsePositiveNumber(raw: string, allowZeroDenominatorCheck = false): ParsedField {
  const parsed = parseRawNumber(raw);
  if (parsed.status !== 'ok') {
    return parsed;
  }
  if (allowZeroDenominatorCheck && parsed.value === 0) {
    return { status: 'error', message: DIVIDE_BY_ZERO_ERROR };
  }
  if (parsed.value <= 0) {
    return { status: 'error', message: POSITIVE_NUMBER_ERROR };
  }
  return parsed;
}

export function parseNonNegativeNumber(raw: string): ParsedField {
  const parsed = parseRawNumber(raw);
  if (parsed.status !== 'ok') {
    return parsed;
  }
  if (parsed.value < 0) {
    return { status: 'error', message: NON_NEGATIVE_NUMBER_ERROR };
  }
  return parsed;
}

export function errorResult(message: string): CalcResult {
  return {
    primary: [],
    steps: [],
    warnings: [],
    error: message,
  };
}
