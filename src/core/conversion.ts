import {
  calcDilutionRatio,
  type DilutionRatioInput,
  type DilutionRatioResult,
} from './dilution.ts';
import { buildCopyText, makeSteps } from './format.ts';
import {
  ALL_CONC_UNITS,
  AMOUNT_UNITS,
  DIVIDE_BY_ZERO_ERROR,
  errorResult,
  fmt,
  fromSI,
  MASS_CONC_UNITS,
  MASS_UNITS,
  massConcToMolarConcSI,
  MOLAR_CONC_UNITS,
  molarConcToMassConcSI,
  POSITIVE_NUMBER_ERROR,
  PPM_ASSUMPTION_NOTE,
  toSI,
  UNIT_TABLE,
  type AmountUnit,
  type CalcResult,
  type MassConcUnit,
  type MassUnit,
  type MolarConcUnit,
  type PrimaryResultItem,
} from './units.ts';

export type AnyConcUnit = MolarConcUnit | MassConcUnit;

export const MISSING_MOLAR_MASS_HINT = '填写摩尔质量后可换算摩尔/质量浓度';

export interface ConcConversionInput {
  value: number;
  unit: AnyConcUnit;
  /** 可选摩尔质量 (g/mol)；未提供时仅换算同量纲浓度 */
  molarMass?: number;
}

export interface ConcConversionResult extends CalcResult {
  raw?: Partial<Record<AnyConcUnit, number>>;
}

/**
 * 6.4 卡片 1：浓度换算
 */
export function convertConcentration(input: ConcConversionInput): ConcConversionResult {
  if (!Number.isFinite(input.value) || input.value <= 0) {
    return errorResult(POSITIVE_NUMBER_ERROR);
  }
  if (input.molarMass !== undefined) {
    if (input.molarMass === 0) return errorResult(DIVIDE_BY_ZERO_ERROR);
    if (!Number.isFinite(input.molarMass) || input.molarMass < 0) {
      return errorResult(POSITIVE_NUMBER_ERROR);
    }
  }

  const inputDim = UNIT_TABLE[input.unit].dimension;
  const hasM = input.molarMass !== undefined && input.molarMass > 0;
  const warnings: string[] = [];

  let molPerL: number | undefined;
  let gPerL: number | undefined;

  if (inputDim === 'molarConc') {
    molPerL = toSI({ value: input.value, unit: input.unit });
    if (hasM) {
      gPerL = molarConcToMassConcSI(molPerL, input.molarMass!);
    } else {
      warnings.push(MISSING_MOLAR_MASS_HINT);
    }
  } else {
    gPerL = toSI({ value: input.value, unit: input.unit });
    if (hasM) {
      molPerL = massConcToMolarConcSI(gPerL, input.molarMass!);
    } else {
      warnings.push(MISSING_MOLAR_MASS_HINT);
    }
  }

  const rawMap: Partial<Record<AnyConcUnit, number>> = {};
  const primary: PrimaryResultItem[] = [];

  const targetUnits: readonly AnyConcUnit[] = hasM
    ? ALL_CONC_UNITS
    : inputDim === 'molarConc'
      ? MOLAR_CONC_UNITS
      : MASS_CONC_UNITS;

  for (const u of targetUnits) {
    const dim = UNIT_TABLE[u].dimension;
    const baseSI = dim === 'molarConc' ? molPerL : gPerL;
    if (baseSI === undefined) continue;
    const converted = fromSI(baseSI, u);
    rawMap[u] = converted;
    if (u === input.unit) continue;
    primary.push({
      label: u === 'ppm' ? `ppm（${PPM_ASSUMPTION_NOTE}）` : u,
      value: fmt(converted),
      unit: u,
      note: u === 'ppm' ? PPM_ASSUMPTION_NOTE : undefined,
    });
  }

  const stepLines: string[] = [];
  if (inputDim === 'molarConc' && molPerL !== undefined) {
    stepLines.push(`换算为标准摩尔浓度：${fmt(input.value)} ${input.unit} = ${fmt(molPerL)} mol/L`);
    if (hasM && gPerL !== undefined) {
      stepLines.push(
        `乘以摩尔质量得质量浓度：g/L = mol/L × M = ${fmt(molPerL)} × ${fmt(input.molarMass!)} = ${fmt(gPerL)} g/L（即 ${fmt(gPerL)} mg/mL）`,
      );
    }
  } else if (gPerL !== undefined) {
    stepLines.push(
      `换算为标准质量浓度：${fmt(input.value)} ${input.unit} = ${fmt(gPerL)} g/L${input.unit === 'ppm' ? `（${PPM_ASSUMPTION_NOTE}）` : ''}`,
    );
    if (hasM && molPerL !== undefined) {
      stepLines.push(
        `除以摩尔质量得摩尔浓度：mol/L = (g/L) / M = ${fmt(gPerL)} / ${fmt(input.molarMass!)} = ${fmt(molPerL)} mol/L（${fmt(molPerL * 1000)} mM）`,
      );
    }
  }
  if (gPerL !== undefined) {
    stepLines.push(`ppm 换算说明：ppm ≈ g/L × 1000 = ${fmt(gPerL * 1000)} ppm（${PPM_ASSUMPTION_NOTE}）`);
  }

  const summaryItems = primary.map((p) =>
    p.unit === 'ppm' ? `${p.value} ppm（${PPM_ASSUMPTION_NOTE}）` : `${p.value} ${p.unit}`,
  );

  const copyText = buildCopyText({
    title: '单位换算 · 浓度换算',
    formula: hasM ? 'g/L = mol/L × M；%w/v = (g/L) / 10；ppm ≈ (g/L) × 1000' : '同量纲十进制换算',
    substitution: `${fmt(input.value)} ${input.unit}${hasM ? `，M = ${fmt(input.molarMass!)} g/mol` : ''}`,
    result: summaryItems.join('；'),
    warnings,
  });

  return {
    primary,
    steps: makeSteps(stepLines),
    warnings,
    copyText,
    raw: rawMap,
  };
}

export interface MassAmountInput {
  direction: 'massToAmount' | 'amountToMass';
  value: number;
  unit: MassUnit | AmountUnit;
  molarMass: number;
}

export interface MassAmountResult extends CalcResult {
  raw?: Partial<Record<MassUnit | AmountUnit, number>>;
}

/**
 * 6.4 卡片 2：质量 ↔ 物质的量
 */
export function convertMassAmount(input: MassAmountInput): MassAmountResult {
  if (input.molarMass === 0) {
    return errorResult(DIVIDE_BY_ZERO_ERROR);
  }
  if (
    !Number.isFinite(input.value) ||
    input.value <= 0 ||
    !Number.isFinite(input.molarMass) ||
    input.molarMass <= 0
  ) {
    return errorResult(POSITIVE_NUMBER_ERROR);
  }

  const raw: Partial<Record<MassUnit | AmountUnit, number>> = {};
  const primary: PrimaryResultItem[] = [];

  if (input.direction === 'massToAmount') {
    if (UNIT_TABLE[input.unit].dimension !== 'mass') {
      return errorResult('请选择质量单位（g / mg / µg）');
    }
    const massG = toSI({ value: input.value, unit: input.unit });
    const nMol = massG / input.molarMass;
    for (const u of AMOUNT_UNITS) {
      const val = fromSI(nMol, u);
      raw[u] = val;
      primary.push({ label: `物质的量 (${u})`, value: fmt(val), unit: u });
    }
    const steps = makeSteps([
      `换算质量：m = ${fmt(input.value)} ${input.unit} = ${fmt(massG)} g`,
      `物质的量 n = m / M = ${fmt(massG)} g / ${fmt(input.molarMass)} g/mol = ${fmt(nMol)} mol（${fmt(nMol * 1000)} mmol）`,
    ]);
    const copyText = buildCopyText({
      title: '单位换算 · 质量转物质的量',
      formula: 'n = m / M',
      substitution: `${fmt(massG)} g / ${fmt(input.molarMass)} g/mol`,
      result: primary.map((p) => `${p.value} ${p.unit}`).join(' = '),
    });
    return { primary, steps, warnings: [], copyText, raw };
  }

  if (UNIT_TABLE[input.unit].dimension !== 'amount') {
    return errorResult('请选择物质的量单位（mol / mmol / µmol）');
  }
  const nMol = toSI({ value: input.value, unit: input.unit });
  const massG = nMol * input.molarMass;
  for (const u of MASS_UNITS) {
    const val = fromSI(massG, u);
    raw[u] = val;
    primary.push({ label: `质量 (${u})`, value: fmt(val), unit: u });
  }
  const steps = makeSteps([
    `换算物质的量：n = ${fmt(input.value)} ${input.unit} = ${fmt(nMol)} mol`,
    `质量 m = n × M = ${fmt(nMol)} mol × ${fmt(input.molarMass)} g/mol = ${fmt(massG)} g（${fmt(massG * 1000)} mg）`,
  ]);
  const copyText = buildCopyText({
    title: '单位换算 · 物质的量转质量',
    formula: 'm = n × M',
    substitution: `${fmt(nMol)} mol × ${fmt(input.molarMass)} g/mol`,
    result: primary.map((p) => `${p.value} ${p.unit}`).join(' = '),
  });
  return { primary, steps, warnings: [], copyText, raw };
}

/**
 * 6.4 卡片 3：稀释倍数 ↔ 比例（复用 5.5 统一约定）
 */
export function convertDilutionFactorRatio(input: DilutionRatioInput): DilutionRatioResult {
  return calcDilutionRatio(input);
}
