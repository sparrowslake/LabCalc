import { buildCopyText, makeSteps } from './format.ts';
import {
  DIVIDE_BY_ZERO_ERROR,
  errorResult,
  fmt,
  INVALID_NUMBER_ERROR,
  POSITIVE_NUMBER_ERROR,
  toSI,
  type CalcResult,
  type MolarConcUnit,
  type PrimaryResultItem,
  type VolumeUnit,
} from './units.ts';

export type ReagentForm = 'solid' | 'liquid';

export interface BufferComponentSpec {
  name: string;
  molarMass: number;
  form: ReagentForm;
  /** 液体试剂密度 g/mL（form === 'liquid' 时必填） */
  densityGPerMl?: number;
  /** 纯度 %，默认 100 */
  purityPercent?: number;
}

export interface BufferPreset {
  id: 'acetate' | 'phosphate' | 'tris' | 'hepes' | 'custom';
  name: string;
  pKa: number;
  acid: BufferComponentSpec;
  base: BufferComponentSpec;
}

export const BUFFER_PKA_FIXED_NOTE = 'pKa 为 25 °C 近似值，实际受温度与离子强度影响';
export const BUFFER_RANGE_WARNING = '目标 pH 偏离 pKa 超过 1 个单位，缓冲能力较弱';

export const BUFFER_PRESETS: readonly BufferPreset[] = [
  {
    id: 'acetate',
    name: '醋酸盐缓冲体系',
    pKa: 4.76,
    acid: {
      name: '冰醋酸',
      molarMass: 60.05,
      form: 'liquid',
      densityGPerMl: 1.049,
      purityPercent: 99.7,
    },
    base: {
      name: '醋酸钠（无水）',
      molarMass: 82.03,
      form: 'solid',
      purityPercent: 100,
    },
  },
  {
    id: 'phosphate',
    name: '磷酸盐缓冲体系',
    pKa: 7.2,
    acid: {
      name: 'NaH₂PO₄',
      molarMass: 119.98,
      form: 'solid',
      purityPercent: 100,
    },
    base: {
      name: 'Na₂HPO₄',
      molarMass: 141.96,
      form: 'solid',
      purityPercent: 100,
    },
  },
  {
    id: 'tris',
    name: 'Tris 缓冲体系',
    pKa: 8.06,
    acid: {
      name: 'Tris-HCl',
      molarMass: 157.6,
      form: 'solid',
      purityPercent: 100,
    },
    base: {
      name: 'Tris 碱',
      molarMass: 121.14,
      form: 'solid',
      purityPercent: 100,
    },
  },
  {
    id: 'hepes',
    name: 'HEPES 缓冲体系',
    pKa: 7.48,
    acid: {
      name: 'HEPES 游离酸',
      molarMass: 238.3,
      form: 'solid',
      purityPercent: 100,
    },
    base: {
      name: 'HEPES 钠盐',
      molarMass: 260.29,
      form: 'solid',
      purityPercent: 100,
    },
  },
  {
    id: 'custom',
    name: '自定义缓冲体系',
    pKa: 7.0,
    acid: {
      name: '共轭酸组分',
      molarMass: 100,
      form: 'solid',
      purityPercent: 100,
    },
    base: {
      name: '共轭碱组分',
      molarMass: 100,
      form: 'solid',
      purityPercent: 100,
    },
  },
];

export interface BufferCalcInput {
  pH: number;
  pKa: number;
  totalConc: { value: number; unit: MolarConcUnit };
  volume: { value: number; unit: VolumeUnit };
  acid: BufferComponentSpec;
  base: BufferComponentSpec;
}

export interface ComponentAmount {
  nMol: number;
  nMmol: number;
  form: ReagentForm;
  massG?: number;
  massMg?: number;
  volumeMl?: number;
  volumeUl?: number;
}

export interface BufferCalcResult extends CalcResult {
  raw?: {
    ratioBaseToAcid: number;
    acid: ComponentAmount;
    base: ComponentAmount;
  };
}

function validateComponent(comp: BufferComponentSpec): string | null {
  const purity = comp.purityPercent ?? 100;
  if (comp.molarMass === 0 || purity === 0) return DIVIDE_BY_ZERO_ERROR;
  if (!Number.isFinite(comp.molarMass) || comp.molarMass <= 0) return POSITIVE_NUMBER_ERROR;
  if (!Number.isFinite(purity) || purity < 0 || purity > 100) {
    return purity < 0 ? POSITIVE_NUMBER_ERROR : '纯度不能超过 100%';
  }
  if (comp.form === 'liquid') {
    if (comp.densityGPerMl === 0) return DIVIDE_BY_ZERO_ERROR;
    if (comp.densityGPerMl === undefined || !Number.isFinite(comp.densityGPerMl) || comp.densityGPerMl <= 0) {
      return POSITIVE_NUMBER_ERROR;
    }
  }
  return null;
}

function computeComponentAmount(nMol: number, spec: BufferComponentSpec): ComponentAmount {
  const nMmol = nMol * 1000;
  const purityRatio = (spec.purityPercent ?? 100) / 100;
  if (spec.form === 'solid') {
    const massG = (nMol * spec.molarMass) / purityRatio;
    const massMg = massG * 1000;
    return { nMol, nMmol, form: 'solid', massG, massMg };
  }
  const volumeMl = (nMol * spec.molarMass) / ((spec.densityGPerMl ?? 1) * purityRatio);
  const volumeUl = volumeMl * 1000;
  return { nMol, nMmol, form: 'liquid', volumeMl, volumeUl };
}

/**
 * 6.3 缓冲液计算（Henderson-Hasselbalch 方程）
 */
export function calcBuffer(input: BufferCalcInput): BufferCalcResult {
  if (!Number.isFinite(input.pH) || !Number.isFinite(input.pKa)) {
    return errorResult(INVALID_NUMBER_ERROR);
  }
  if (input.pH < 0 || input.pH > 14) {
    return errorResult('目标 pH 应在 0–14 范围内');
  }
  if (
    !Number.isFinite(input.totalConc.value) ||
    input.totalConc.value <= 0 ||
    !Number.isFinite(input.volume.value) ||
    input.volume.value <= 0
  ) {
    return errorResult(POSITIVE_NUMBER_ERROR);
  }

  const acidErr = validateComponent(input.acid);
  if (acidErr !== null) return errorResult(acidErr);
  const baseErr = validateComponent(input.base);
  if (baseErr !== null) return errorResult(baseErr);

  const concM = toSI(input.totalConc);
  const volL = toSI(input.volume);
  const totalMol = concM * volL;
  const totalMmol = totalMol * 1000;

  const r = Math.pow(10, input.pH - input.pKa);
  const nAcidMol = totalMol / (1 + r);
  const nBaseMol = (totalMol * r) / (1 + r);

  const acidAmount = computeComponentAmount(nAcidMol, input.acid);
  const baseAmount = computeComponentAmount(nBaseMol, input.base);

  const warnings: string[] = [];
  if (Math.abs(input.pH - input.pKa) > 1) {
    warnings.push(BUFFER_RANGE_WARNING);
  }

  const primary: PrimaryResultItem[] = [
    { label: '碱 / 酸摩尔比 (r : 1)', value: `${fmt(r)} : 1`, unit: '' },
    { label: `${input.acid.name} 物质的量`, value: fmt(acidAmount.nMmol), unit: 'mmol' },
    { label: `${input.base.name} 物质的量`, value: fmt(baseAmount.nMmol), unit: 'mmol' },
  ];

  const stepLines: string[] = [
    `碱酸摩尔比 r = [碱]/[酸] = 10^(pH − pKa) = 10^(${fmt(input.pH)} − ${fmt(input.pKa)}) = ${fmt(r)}`,
    `总物质的量 n_总 = C_total × V = ${fmt(concM)} mol/L × ${fmt(volL)} L = ${fmt(totalMmol)} mmol`,
    `n_酸 = n_总 / (1 + r) = ${fmt(totalMmol)} / (1 + ${fmt(r)}) = ${fmt(acidAmount.nMmol)} mmol；n_碱 = n_总 × r / (1 + r) = ${fmt(baseAmount.nMmol)} mmol`,
  ];

  const resultSummaryParts: string[] = [`r = ${fmt(r)} : 1`];

  const appendComponentDisplay = (spec: BufferComponentSpec, amt: ComponentAmount): void => {
    const purity = spec.purityPercent ?? 100;
    if (amt.form === 'solid' && amt.massG !== undefined && amt.massMg !== undefined) {
      primary.push(
        { label: `${spec.name} 称样量 (g)`, value: fmt(amt.massG), unit: 'g' },
        { label: `${spec.name} 称样量 (mg)`, value: fmt(amt.massMg), unit: 'mg' },
      );
      stepLines.push(
        `${spec.name}称样量 m = n × M${purity !== 100 ? ` / (${fmt(purity)}%)` : ''} = ${fmt(amt.nMol)} mol × ${fmt(spec.molarMass)} g/mol${purity !== 100 ? ` / ${fmt(purity / 100)}` : ''} = ${fmt(amt.massG)} g（${fmt(amt.massMg)} mg）`,
      );
      resultSummaryParts.push(`${spec.name} ${fmt(amt.massG)} g（${fmt(amt.massMg)} mg）`);
    } else if (amt.form === 'liquid' && amt.volumeMl !== undefined && amt.volumeUl !== undefined) {
      primary.push(
        { label: `${spec.name} 所需体积 (µL)`, value: fmt(amt.volumeUl), unit: 'µL' },
        { label: `${spec.name} 所需体积 (mL)`, value: fmt(amt.volumeMl), unit: 'mL' },
      );
      stepLines.push(
        `${spec.name}体积 V = (n × M) / (ρ × 纯度/100) = (${fmt(amt.nMol)} × ${fmt(spec.molarMass)}) / (${fmt(spec.densityGPerMl ?? 1)} × ${fmt(purity / 100)}) = ${fmt(amt.volumeMl)} mL（${fmt(amt.volumeUl)} µL）`,
      );
      resultSummaryParts.push(`${spec.name} ${fmt(amt.volumeUl)} µL（${fmt(amt.volumeMl)} mL）`);
    }
  };

  appendComponentDisplay(input.acid, acidAmount);
  appendComponentDisplay(input.base, baseAmount);

  const copyText = buildCopyText({
    title: '缓冲液配制',
    formula: 'r = 10^(pH − pKa)；n_酸 = C_total × V / (1 + r)；n_碱 = C_total × V × r / (1 + r)',
    substitution: `pH = ${fmt(input.pH)}，pKa = ${fmt(input.pKa)}，C_total = ${fmt(input.totalConc.value)} ${input.totalConc.unit}，V = ${fmt(input.volume.value)} ${input.volume.unit}`,
    result: resultSummaryParts.join('；'),
    warnings: [...warnings, BUFFER_PKA_FIXED_NOTE],
  });

  return {
    primary,
    steps: makeSteps(stepLines),
    warnings,
    copyText,
    raw: {
      ratioBaseToAcid: r,
      acid: acidAmount,
      base: baseAmount,
    },
  };
}
