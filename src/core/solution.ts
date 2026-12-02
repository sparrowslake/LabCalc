import { buildCopyText, makeSteps } from './format.ts';
import {
  DIVIDE_BY_ZERO_ERROR,
  errorResult,
  fmt,
  POSITIVE_NUMBER_ERROR,
  toSI,
  type CalcResult,
  type MassUnit,
  type MolarConcUnit,
  type VolumeUnit,
} from './units.ts';

export type SolutionMode = 'massToConc' | 'concToMass' | 'liquidReagent';

export interface MassToConcInput {
  mass: { value: number; unit: MassUnit };
  volume: { value: number; unit: VolumeUnit };
  molarMass: number;
  purityPercent?: number;
}

export interface MassToConcResult extends CalcResult {
  raw?: {
    mPureG: number;
    nMol: number;
    concM: number;
    concMM: number;
    mgPerMl: number;
    percentWV: number;
  };
}

export interface ConcToMassInput {
  conc: { value: number; unit: MolarConcUnit };
  volume: { value: number; unit: VolumeUnit };
  molarMass: number;
  purityPercent?: number;
}

export interface ConcToMassResult extends CalcResult {
  raw?: {
    mPureG: number;
    massG: number;
    massMg: number;
  };
}

export interface LiquidReagentInput {
  conc: { value: number; unit: MolarConcUnit };
  volume: { value: number; unit: VolumeUnit };
  molarMass: number;
  purityPercent?: number;
  densityGPerMl: number;
}

export interface LiquidReagentResult extends CalcResult {
  raw?: {
    mPureG: number;
    volumeMl: number;
    volumeUl: number;
  };
}

function validatePurity(purity: number): string | null {
  if (!Number.isFinite(purity)) return POSITIVE_NUMBER_ERROR;
  if (purity === 0) return DIVIDE_BY_ZERO_ERROR;
  if (purity < 0) return POSITIVE_NUMBER_ERROR;
  if (purity > 100) return '纯度不能超过 100%';
  return null;
}

/**
 * 6.1 模式 A：已知质量求浓度
 */
export function calcMassToConc(input: MassToConcInput): MassToConcResult {
  const purity = input.purityPercent ?? 100;

  if (input.molarMass === 0 || input.volume.value === 0) {
    return errorResult(DIVIDE_BY_ZERO_ERROR);
  }
  if (
    !Number.isFinite(input.mass.value) ||
    input.mass.value <= 0 ||
    !Number.isFinite(input.volume.value) ||
    input.volume.value <= 0 ||
    !Number.isFinite(input.molarMass) ||
    input.molarMass <= 0
  ) {
    return errorResult(POSITIVE_NUMBER_ERROR);
  }
  const purityErr = validatePurity(purity);
  if (purityErr !== null) {
    return errorResult(purityErr);
  }

  const massG = toSI(input.mass);
  const volL = toSI(input.volume);
  const volMl = volL * 1000;
  const purityRatio = purity / 100;

  const mPureG = massG * purityRatio;
  const nMol = mPureG / input.molarMass;
  const concM = nMol / volL;
  const concMM = concM * 1000;
  const mgPerMl = concM * input.molarMass;
  const percentWV = (mPureG / volMl) * 100;

  const steps = makeSteps([
    `折算纯溶质质量 m_纯 = ${fmt(input.mass.value)} ${input.mass.unit}（${fmt(massG)} g）× (${fmt(purity)} / 100) = ${fmt(mPureG)} g`,
    `物质的量 n = m_纯 / M = ${fmt(mPureG)} g / ${fmt(input.molarMass)} g/mol = ${fmt(nMol)} mol`,
    `摩尔浓度 c = n / V = ${fmt(nMol)} mol / ${fmt(volL)} L = ${fmt(concM)} M（${fmt(concMM)} mM）`,
    `质量浓度 = c × M = ${fmt(concM)} mol/L × ${fmt(input.molarMass)} g/mol = ${fmt(mgPerMl)} mg/mL；质量体积比 = (${fmt(mPureG)} g / ${fmt(volMl)} mL) × 100 = ${fmt(percentWV)} %w/v`,
  ]);

  const copyText = buildCopyText({
    title: '溶液配制 · 已知质量求浓度',
    formula: 'n = m × (纯度/100) / M；c = n / V；mg/mL = c × M；%w/v = (m_纯 / V_mL) × 100',
    substitution: `m = ${fmt(massG)} g，纯度 = ${fmt(purity)}%，M = ${fmt(input.molarMass)} g/mol，V = ${fmt(volL)} L`,
    result: `${fmt(concM)} M（${fmt(concMM)} mM）；${fmt(mgPerMl)} mg/mL；${fmt(percentWV)} %w/v`,
  });

  return {
    primary: [
      { label: '摩尔浓度 (M)', value: fmt(concM), unit: 'M' },
      { label: '摩尔浓度 (mM)', value: fmt(concMM), unit: 'mM' },
      { label: '质量浓度', value: fmt(mgPerMl), unit: 'mg/mL' },
      { label: '质量体积比', value: fmt(percentWV), unit: '%w/v' },
    ],
    steps,
    warnings: [],
    copyText,
    raw: { mPureG, nMol, concM, concMM, mgPerMl, percentWV },
  };
}

/**
 * 6.1 模式 B：目标浓度求质量
 */
export function calcConcToMass(input: ConcToMassInput): ConcToMassResult {
  const purity = input.purityPercent ?? 100;
  const purityErr = validatePurity(purity);
  if (purityErr !== null) {
    return errorResult(purityErr);
  }
  if (
    !Number.isFinite(input.conc.value) ||
    input.conc.value <= 0 ||
    !Number.isFinite(input.volume.value) ||
    input.volume.value <= 0 ||
    !Number.isFinite(input.molarMass) ||
    input.molarMass <= 0
  ) {
    return errorResult(POSITIVE_NUMBER_ERROR);
  }

  const concM = toSI(input.conc);
  const volL = toSI(input.volume);
  const purityRatio = purity / 100;

  const mPureG = concM * volL * input.molarMass;
  const massG = mPureG / purityRatio;
  const massMg = massG * 1000;

  const stepLines = [
    `统一为国际单位：c = ${fmt(input.conc.value)} ${input.conc.unit} = ${fmt(concM)} mol/L，V = ${fmt(input.volume.value)} ${input.volume.unit} = ${fmt(volL)} L`,
    `纯溶质质量 m_纯 = c × V × M = ${fmt(concM)} × ${fmt(volL)} × ${fmt(input.molarMass)} = ${fmt(mPureG)} g`,
  ];
  if (purity !== 100) {
    stepLines.push(
      `按纯度折算实际称样量 m = m_纯 / (${fmt(purity)} / 100) = ${fmt(massG)} g（${fmt(massMg)} mg）`,
    );
  } else {
    stepLines.push(`所需称样量 m = ${fmt(massG)} g（${fmt(massMg)} mg）`);
  }

  const formula = purity === 100 ? 'm = c × V × M' : 'm = (c × V × M) / (纯度/100)';
  const substitution =
    purity === 100
      ? `${fmt(concM)} mol/L × ${fmt(volL)} L × ${fmt(input.molarMass)} g/mol`
      : `(${fmt(concM)} mol/L × ${fmt(volL)} L × ${fmt(input.molarMass)} g/mol) / (${fmt(purity)}/100)`;

  const copyText = buildCopyText({
    title: '溶液配制 · 目标浓度求质量',
    formula,
    substitution,
    result: `${fmt(massG)} g（${fmt(massMg)} mg）`,
  });

  return {
    primary: [
      { label: '所需称样量 (g)', value: fmt(massG), unit: 'g' },
      { label: '所需称样量 (mg)', value: fmt(massMg), unit: 'mg' },
    ],
    steps: makeSteps(stepLines),
    warnings: [],
    copyText,
    raw: { mPureG, massG, massMg },
  };
}

/**
 * 6.1 模式 C：液体试剂配制
 */
export function calcLiquidReagent(input: LiquidReagentInput): LiquidReagentResult {
  const purity = input.purityPercent ?? 100;
  if (input.densityGPerMl === 0 || purity === 0) {
    return errorResult(DIVIDE_BY_ZERO_ERROR);
  }
  const purityErr = validatePurity(purity);
  if (purityErr !== null) {
    return errorResult(purityErr);
  }
  if (
    !Number.isFinite(input.conc.value) ||
    input.conc.value <= 0 ||
    !Number.isFinite(input.volume.value) ||
    input.volume.value <= 0 ||
    !Number.isFinite(input.molarMass) ||
    input.molarMass <= 0 ||
    !Number.isFinite(input.densityGPerMl) ||
    input.densityGPerMl <= 0
  ) {
    return errorResult(POSITIVE_NUMBER_ERROR);
  }

  const concM = toSI(input.conc);
  const volL = toSI(input.volume);
  const volTargetMl = volL * 1000;
  const purityRatio = purity / 100;

  const mPureG = concM * volL * input.molarMass;
  const volumeMl = mPureG / (input.densityGPerMl * purityRatio);
  const volumeUl = volumeMl * 1000;

  const warnings: string[] = [];
  if (volumeMl > volTargetMl) {
    warnings.push('所需原液体积超过目标总体积，请核对目标浓度、原液纯度与密度');
  }

  const steps = makeSteps([
    `统一单位：c = ${fmt(concM)} mol/L，V = ${fmt(volL)} L`,
    `所需纯溶质质量 m_纯 = c × V × M = ${fmt(concM)} × ${fmt(volL)} × ${fmt(input.molarMass)} = ${fmt(mPureG)} g`,
    `所需液体试剂体积 V_试剂 = m_纯 / (ρ × 纯度/100) = ${fmt(mPureG)} / (${fmt(input.densityGPerMl)} × ${fmt(purityRatio)}) = ${fmt(volumeMl)} mL（${fmt(volumeUl)} µL）`,
  ]);

  const copyText = buildCopyText({
    title: '溶液配制 · 液体试剂配制',
    formula: 'V_试剂 = (c × V × M) / (ρ × 纯度/100)',
    substitution: `(${fmt(concM)} mol/L × ${fmt(volL)} L × ${fmt(input.molarMass)} g/mol) / (${fmt(input.densityGPerMl)} g/mL × ${fmt(purity)}/100)`,
    result: `${fmt(volumeMl)} mL（${fmt(volumeUl)} µL）`,
    warnings,
  });

  return {
    primary: [
      { label: '所需试剂体积 (mL)', value: fmt(volumeMl), unit: 'mL' },
      { label: '所需试剂体积 (µL)', value: fmt(volumeUl), unit: 'µL' },
    ],
    steps,
    warnings,
    copyText,
    raw: { mPureG, volumeMl, volumeUl },
  };
}
