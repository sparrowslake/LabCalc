import { buildCopyText, makeSteps } from './format.ts';
import {
  DIVIDE_BY_ZERO_ERROR,
  errorResult,
  fmt,
  fromSI,
  INVALID_NUMBER_ERROR,
  NON_NEGATIVE_NUMBER_ERROR,
  parseRawNumber,
  POSITIVE_NUMBER_ERROR,
  toSI,
  UNIT_TABLE,
  type CalcResult,
  type MassConcUnit,
  type MolarConcUnit,
  type VolumeUnit,
} from './units.ts';

export type DilutionUnknown = 'C1' | 'V1' | 'C2' | 'V2';
export type ConcUnit = MolarConcUnit | MassConcUnit;

export interface SingleDilutionInput {
  solveFor: DilutionUnknown;
  c1?: { value: number; unit: ConcUnit };
  v1?: { value: number; unit: VolumeUnit };
  c2?: { value: number; unit: ConcUnit };
  v2?: { value: number; unit: VolumeUnit };
  outputUnit?: ConcUnit | VolumeUnit;
}

export interface SingleDilutionResult extends CalcResult {
  raw?: {
    solvedValue: number;
    solvedUnit: ConcUnit | VolumeUnit;
    diluentVolume?: number;
    diluentUnit?: VolumeUnit;
  };
}

/**
 * 6.2 模式 1：单步稀释 C₁V₁ = C₂V₂
 */
export function calcSingleDilution(input: SingleDilutionInput): SingleDilutionResult {
  const { solveFor } = input;

  if (solveFor === 'V1') {
    if (!input.c1 || !input.c2 || !input.v2) return errorResult('请完整填写 C₁、C₂、V₂');
    if (input.c1.value === 0) return errorResult(DIVIDE_BY_ZERO_ERROR);
    if (
      !Number.isFinite(input.c1.value) ||
      input.c1.value < 0 ||
      !Number.isFinite(input.c2.value) ||
      input.c2.value <= 0 ||
      !Number.isFinite(input.v2.value) ||
      input.v2.value <= 0
    ) {
      return errorResult(POSITIVE_NUMBER_ERROR);
    }
    if (UNIT_TABLE[input.c1.unit].dimension !== UNIT_TABLE[input.c2.unit].dimension) {
      return errorResult('C₁ 与 C₂ 须使用同类型浓度单位（同为摩尔浓度或同为质量浓度）');
    }

    const c1SI = toSI(input.c1);
    const c2SI = toSI(input.c2);
    const v2SI = toSI(input.v2);
    const outUnit = (input.outputUnit as VolumeUnit | undefined) ?? input.v2.unit;

    const v1SI = (c2SI * v2SI) / c1SI;
    const v1Out = fromSI(v1SI, outUnit);
    const diluentSI = v2SI - v1SI;
    const diluentOut = fromSI(diluentSI, outUnit);

    const warnings: string[] = [];
    if (c2SI > c1SI) {
      warnings.push('目标浓度 C₂ 高于母液浓度 C₁，无法仅靠加入稀释液配制');
    }

    const steps = makeSteps([
      `由 C₁V₁ = C₂V₂ 得求解式：V₁ = (C₂ × V₂) / C₁`,
      `代入（统一单位）：V₁ = (${fmt(c2SI)} × ${fmt(v2SI)} L) / ${fmt(c1SI)} = ${fmt(v1SI)} L = ${fmt(v1Out)} ${outUnit}`,
      `所需稀释液体积 V_稀释液 = V₂ − V₁ = ${fmt(fromSI(v2SI, outUnit))} − ${fmt(v1Out)} = ${fmt(diluentOut)} ${outUnit}`,
    ]);

    const copyText = buildCopyText({
      title: '稀释与标准曲线 · 单步稀释',
      formula: 'V₁ = (C₂ × V₂) / C₁；V_稀释液 = V₂ − V₁',
      substitution: `(${fmt(input.c2.value)} ${input.c2.unit} × ${fmt(input.v2.value)} ${input.v2.unit}) / ${fmt(input.c1.value)} ${input.c1.unit}`,
      result: `V₁ = ${fmt(v1Out)} ${outUnit}，稀释液 = ${fmt(diluentOut)} ${outUnit}`,
      warnings,
    });

    return {
      primary: [
        { label: '所需母液体积 V₁', value: fmt(v1Out), unit: outUnit },
        { label: '所需稀释液体积', value: fmt(diluentOut), unit: outUnit },
      ],
      steps,
      warnings,
      copyText,
      raw: {
        solvedValue: v1Out,
        solvedUnit: outUnit,
        diluentVolume: diluentOut,
        diluentUnit: outUnit,
      },
    };
  }

  if (solveFor === 'V2') {
    if (!input.c1 || !input.v1 || !input.c2) return errorResult('请完整填写 C₁、V₁、C₂');
    if (input.c2.value === 0) return errorResult(DIVIDE_BY_ZERO_ERROR);
    if (
      !Number.isFinite(input.c1.value) ||
      input.c1.value <= 0 ||
      !Number.isFinite(input.v1.value) ||
      input.v1.value <= 0 ||
      !Number.isFinite(input.c2.value) ||
      input.c2.value < 0
    ) {
      return errorResult(POSITIVE_NUMBER_ERROR);
    }
    if (UNIT_TABLE[input.c1.unit].dimension !== UNIT_TABLE[input.c2.unit].dimension) {
      return errorResult('C₁ 与 C₂ 须使用同类型浓度单位（同为摩尔浓度或同为质量浓度）');
    }

    const c1SI = toSI(input.c1);
    const v1SI = toSI(input.v1);
    const c2SI = toSI(input.c2);
    const outUnit = (input.outputUnit as VolumeUnit | undefined) ?? input.v1.unit;

    const v2SI = (c1SI * v1SI) / c2SI;
    const v2Out = fromSI(v2SI, outUnit);
    const diluentOut = fromSI(v2SI - v1SI, outUnit);

    const warnings: string[] = [];
    if (c2SI > c1SI) {
      warnings.push('目标浓度 C₂ 高于母液浓度 C₁，计算所得终体积小于母液体积');
    }

    const steps = makeSteps([
      `由 C₁V₁ = C₂V₂ 得求解式：V₂ = (C₁ × V₁) / C₂`,
      `代入（统一单位）：V₂ = (${fmt(c1SI)} × ${fmt(v1SI)} L) / ${fmt(c2SI)} = ${fmt(v2SI)} L = ${fmt(v2Out)} ${outUnit}`,
      `所需稀释液体积 V_稀释液 = V₂ − V₁ = ${fmt(v2Out)} − ${fmt(fromSI(v1SI, outUnit))} = ${fmt(diluentOut)} ${outUnit}`,
    ]);

    const copyText = buildCopyText({
      title: '稀释与标准曲线 · 单步稀释',
      formula: 'V₂ = (C₁ × V₁) / C₂；V_稀释液 = V₂ − V₁',
      substitution: `(${fmt(input.c1.value)} ${input.c1.unit} × ${fmt(input.v1.value)} ${input.v1.unit}) / ${fmt(input.c2.value)} ${input.c2.unit}`,
      result: `V₂ = ${fmt(v2Out)} ${outUnit}，稀释液 = ${fmt(diluentOut)} ${outUnit}`,
      warnings,
    });

    return {
      primary: [
        { label: '最终总体积 V₂', value: fmt(v2Out), unit: outUnit },
        { label: '所需稀释液体积', value: fmt(diluentOut), unit: outUnit },
      ],
      steps,
      warnings,
      copyText,
      raw: {
        solvedValue: v2Out,
        solvedUnit: outUnit,
        diluentVolume: diluentOut,
        diluentUnit: outUnit,
      },
    };
  }

  if (solveFor === 'C2') {
    if (!input.c1 || !input.v1 || !input.v2) return errorResult('请完整填写 C₁、V₁、V₂');
    if (input.v2.value === 0) return errorResult(DIVIDE_BY_ZERO_ERROR);
    if (
      !Number.isFinite(input.c1.value) ||
      input.c1.value <= 0 ||
      !Number.isFinite(input.v1.value) ||
      input.v1.value <= 0 ||
      !Number.isFinite(input.v2.value) ||
      input.v2.value < 0
    ) {
      return errorResult(POSITIVE_NUMBER_ERROR);
    }

    const c1SI = toSI(input.c1);
    const v1SI = toSI(input.v1);
    const v2SI = toSI(input.v2);
    const outUnit = (input.outputUnit as ConcUnit | undefined) ?? input.c1.unit;

    const c2SI = (c1SI * v1SI) / v2SI;
    const c2Out = fromSI(c2SI, outUnit);

    const warnings: string[] = [];
    if (v1SI > v2SI) {
      warnings.push('母液体积 V₁ 大于终体积 V₂，计算结果对应浓缩而非稀释');
    }

    const steps = makeSteps([
      `由 C₁V₁ = C₂V₂ 得求解式：C₂ = (C₁ × V₁) / V₂`,
      `代入（统一单位）：C₂ = (${fmt(c1SI)} × ${fmt(v1SI)} L) / ${fmt(v2SI)} L = ${fmt(c2Out)} ${outUnit}`,
    ]);

    const copyText = buildCopyText({
      title: '稀释与标准曲线 · 单步稀释',
      formula: 'C₂ = (C₁ × V₁) / V₂',
      substitution: `(${fmt(input.c1.value)} ${input.c1.unit} × ${fmt(input.v1.value)} ${input.v1.unit}) / ${fmt(input.v2.value)} ${input.v2.unit}`,
      result: `C₂ = ${fmt(c2Out)} ${outUnit}`,
      warnings,
    });

    return {
      primary: [{ label: '稀释后浓度 C₂', value: fmt(c2Out), unit: outUnit }],
      steps,
      warnings,
      copyText,
      raw: { solvedValue: c2Out, solvedUnit: outUnit },
    };
  }

  // solveFor === 'C1'
  if (!input.v1 || !input.c2 || !input.v2) return errorResult('请完整填写 V₁、C₂、V₂');
  if (input.v1.value === 0) return errorResult(DIVIDE_BY_ZERO_ERROR);
  if (
    !Number.isFinite(input.v1.value) ||
    input.v1.value < 0 ||
    !Number.isFinite(input.c2.value) ||
    input.c2.value <= 0 ||
    !Number.isFinite(input.v2.value) ||
    input.v2.value <= 0
  ) {
    return errorResult(POSITIVE_NUMBER_ERROR);
  }

  const v1SI = toSI(input.v1);
  const c2SI = toSI(input.c2);
  const v2SI = toSI(input.v2);
  const outUnit = (input.outputUnit as ConcUnit | undefined) ?? input.c2.unit;

  const c1SI = (c2SI * v2SI) / v1SI;
  const c1Out = fromSI(c1SI, outUnit);

  const warnings: string[] = [];
  if (v1SI > v2SI) {
    warnings.push('母液体积 V₁ 大于终体积 V₂，请核对体积输入');
  }

  const steps = makeSteps([
    `由 C₁V₁ = C₂V₂ 得求解式：C₁ = (C₂ × V₂) / V₁`,
    `代入（统一单位）：C₁ = (${fmt(c2SI)} × ${fmt(v2SI)} L) / ${fmt(v1SI)} L = ${fmt(c1Out)} ${outUnit}`,
  ]);

  const copyText = buildCopyText({
    title: '稀释与标准曲线 · 单步稀释',
    formula: 'C₁ = (C₂ × V₂) / V₁',
    substitution: `(${fmt(input.c2.value)} ${input.c2.unit} × ${fmt(input.v2.value)} ${input.v2.unit}) / ${fmt(input.v1.value)} ${input.v1.unit}`,
    result: `C₁ = ${fmt(c1Out)} ${outUnit}`,
    warnings,
  });

  return {
    primary: [{ label: '所需母液浓度 C₁', value: fmt(c1Out), unit: outUnit }],
    steps,
    warnings,
    copyText,
    raw: { solvedValue: c1Out, solvedUnit: outUnit },
  };
}

export interface SerialDilutionRow {
  tubeIndex: number;
  targetConcMm: number;
  stockVolUl: number;
  diluentVolUl: number;
  dilutionFactor: number | null;
  targetConcFormatted: string;
  stockVolFormatted: string;
  diluentVolFormatted: string;
  dilutionFactorFormatted: string;
}

export interface SerialDilutionInput {
  stockConcMm: number;
  finalVolMl: number;
  targetsRaw: string;
}

export interface SerialDilutionResult extends CalcResult {
  rows: SerialDilutionRow[];
  tsv: string;
}

export function parseTargetList(raw: string):
  | { status: 'empty' }
  | { status: 'error'; message: string }
  | { status: 'ok'; values: number[] } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { status: 'empty' };
  }
  const tokens = trimmed
    .split(/[,，;\r\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (tokens.length === 0) {
    return { status: 'empty' };
  }

  const values: number[] = [];
  for (const token of tokens) {
    const parsed = parseRawNumber(token);
    if (parsed.status !== 'ok') {
      return { status: 'error', message: `目标浓度「${token}」无效：${INVALID_NUMBER_ERROR}` };
    }
    if (parsed.value < 0) {
      return { status: 'error', message: `目标浓度「${token}」无效：${NON_NEGATIVE_NUMBER_ERROR}` };
    }
    values.push(parsed.value);
  }
  return { status: 'ok', values };
}

/**
 * 6.2 模式 2：系列标准曲线
 */
export function calcSerialDilution(input: SerialDilutionInput): SerialDilutionResult {
  if (input.stockConcMm === 0) {
    return { ...errorResult(DIVIDE_BY_ZERO_ERROR), rows: [], tsv: '' };
  }
  if (
    !Number.isFinite(input.stockConcMm) ||
    input.stockConcMm < 0 ||
    !Number.isFinite(input.finalVolMl) ||
    input.finalVolMl <= 0
  ) {
    return { ...errorResult(POSITIVE_NUMBER_ERROR), rows: [], tsv: '' };
  }

  const parsedTargets = parseTargetList(input.targetsRaw);
  if (parsedTargets.status === 'empty') {
    return { primary: [], steps: [], warnings: [], rows: [], tsv: '' };
  }
  if (parsedTargets.status === 'error') {
    return { ...errorResult(parsedTargets.message), rows: [], tsv: '' };
  }

  const finalVolUl = input.finalVolMl * 1000;
  const rows: SerialDilutionRow[] = [];
  const warnings: string[] = [];

  for (let i = 0; i < parsedTargets.values.length; i++) {
    const cTarget = parsedTargets.values[i]!;
    if (cTarget > input.stockConcMm) {
      return {
        ...errorResult(
          `第 ${i + 1} 管目标浓度（${fmt(cTarget)} mM）高于储备液浓度（${fmt(input.stockConcMm)} mM）`,
        ),
        rows: [],
        tsv: '',
      };
    }

    const stockVolUl = cTarget === 0 ? 0 : (cTarget * finalVolUl) / input.stockConcMm;
    const diluentVolUl = finalVolUl - stockVolUl;
    const df = cTarget === 0 ? null : input.stockConcMm / cTarget;

    if (stockVolUl > 0 && stockVolUl < 10) {
      warnings.push(
        `第 ${i + 1} 管移液 ${fmt(stockVolUl)} µL 小于 10 µL，建议先用储备液配 10× 中间液再稀释`,
      );
    }

    rows.push({
      tubeIndex: i + 1,
      targetConcMm: cTarget,
      stockVolUl,
      diluentVolUl,
      dilutionFactor: df,
      targetConcFormatted: fmt(cTarget),
      stockVolFormatted: fmt(stockVolUl),
      diluentVolFormatted: fmt(diluentVolUl),
      dilutionFactorFormatted: df === null ? '—' : fmt(df),
    });
  }

  const tsvHeader = '管号\t目标浓度(mM)\t移液体积(µL)\t稀释液体积(µL)\t稀释倍数';
  const tsvLines = rows.map(
    (r) =>
      `${r.tubeIndex}\t${r.targetConcFormatted}\t${r.stockVolFormatted}\t${r.diluentVolFormatted}\t${r.dilutionFactorFormatted}`,
  );
  const tsv = [tsvHeader, ...tsvLines].join('\n');

  const steps = makeSteps([
    `每管终体积 V_f = ${fmt(input.finalVolMl)} mL = ${fmt(finalVolUl)} µL，储备液浓度 C_s = ${fmt(input.stockConcMm)} mM`,
    `各管母液移液体积 V_stock = C_target × V_f / C_s，稀释液体积 V_diluent = V_f − V_stock，稀释倍数 DF = C_s / C_target`,
  ]);

  const copyText = buildCopyText({
    title: '稀释与标准曲线 · 系列标准曲线',
    formula: 'V_stock = C_target × V_f / C_s；V_diluent = V_f − V_stock；DF = C_s / C_target',
    substitution: `C_s = ${fmt(input.stockConcMm)} mM，V_f = ${fmt(input.finalVolMl)} mL，共 ${rows.length} 管`,
    result: `已生成 ${rows.length} 管配制表（详见 TSV 表格）`,
    warnings,
  });

  return {
    primary: [
      { label: '标准曲线管数', value: String(rows.length), unit: '管' },
      { label: '单管终体积', value: fmt(finalVolUl), unit: 'µL' },
    ],
    steps,
    warnings,
    copyText,
    rows,
    tsv,
  };
}

export type RatioConvertMode = 'fromFactor' | 'fromRatio';

export interface DilutionRatioInput {
  mode: RatioConvertMode;
  /** 当 mode === 'fromFactor' 时为稀释倍数 n；当 mode === 'fromRatio' 时为稀释液份数 m（比例 1:m） */
  value: number;
}

export interface DilutionRatioResult extends CalcResult {
  raw?: {
    factor: number;
    diluentParts: number;
    ratioText: string;
    mixDescription: string;
  };
}

/**
 * 解析比例输入：支持 "1:9"、"1 : 9" 或直接输入 m 的数值 "9"
 */
export function parseRatioDiluentParts(raw: string):
  | { status: 'empty' }
  | { status: 'error'; message: string }
  | { status: 'ok'; diluentParts: number } {
  const trimmed = raw.trim();
  if (trimmed === '') return { status: 'empty' };

  const colonMatch = /^1\s*[:：]\s*(.+)$/.exec(trimmed);
  const targetPart = colonMatch ? colonMatch[1]!.trim() : trimmed;
  if (trimmed.includes(':') || trimmed.includes('：')) {
    if (!colonMatch) {
      return { status: 'error', message: '比例请按「1:m」格式输入（如 1:9）或直接输入稀释液份数 m' };
    }
  }
  const parsed = parseRawNumber(targetPart);
  if (parsed.status !== 'ok') {
    return { status: 'error', message: INVALID_NUMBER_ERROR };
  }
  if (parsed.value < 0) {
    return { status: 'error', message: NON_NEGATIVE_NUMBER_ERROR };
  }
  return { status: 'ok', diluentParts: parsed.value };
}

/**
 * 5.5 / 6.2 模式 3：稀释倍数与比例互转
 * 约定：
 * - 稀释 n 倍 = 1 份母液 + (n - 1) 份稀释液，最终体积 n 份
 * - 比例 1:m = 1 份母液 + m 份稀释液，稀释倍数 = m + 1
 */
export function calcDilutionRatio(input: DilutionRatioInput): DilutionRatioResult {
  if (!Number.isFinite(input.value)) {
    return errorResult(INVALID_NUMBER_ERROR);
  }

  let factor: number;
  let diluentParts: number;

  if (input.mode === 'fromFactor') {
    if (input.value <= 0) {
      return errorResult(POSITIVE_NUMBER_ERROR);
    }
    if (input.value < 1) {
      return errorResult('稀释倍数须大于或等于 1');
    }
    factor = input.value;
    diluentParts = factor - 1;
  } else {
    if (input.value < 0) {
      return errorResult(NON_NEGATIVE_NUMBER_ERROR);
    }
    diluentParts = input.value;
    factor = diluentParts + 1;
  }

  const ratioText = `1:${fmt(diluentParts)}`;
  const mixDescription = `1 份母液 + ${fmt(diluentParts)} 份稀释液（最终总体积 ${fmt(factor)} 份）`;

  const steps = makeSteps(
    input.mode === 'fromFactor'
      ? [
          `按约定：稀释 n 倍 = 1 份母液 + (n − 1) 份稀释液`,
          `稀释液份数 m = ${fmt(factor)} − 1 = ${fmt(diluentParts)}，对应比例 ${ratioText}`,
        ]
      : [
          `按约定：比例 1:m = 1 份母液 + m 份稀释液，稀释倍数 n = m + 1`,
          `稀释倍数 n = ${fmt(diluentParts)} + 1 = ${fmt(factor)}×`,
        ],
  );

  const copyText = buildCopyText({
    title: '稀释倍数与比例换算',
    formula: '稀释 n 倍 ⇔ 比例 1:(n − 1) ⇔ 1 份母液 + (n − 1) 份稀释液',
    substitution:
      input.mode === 'fromFactor' ? `n = ${fmt(factor)}×` : `比例 = 1:${fmt(diluentParts)}`,
    result: `${fmt(factor)}×（比例 ${ratioText}，${mixDescription}）`,
  });

  return {
    primary: [
      { label: '稀释倍数', value: fmt(factor), unit: '×' },
      { label: '母液 : 稀释液比例', value: ratioText, unit: '' },
      { label: '配制说明', value: `1 份母液 + ${fmt(diluentParts)} 份稀释液`, unit: '' },
    ],
    steps,
    warnings: [],
    copyText,
    raw: { factor, diluentParts, ratioText, mixDescription },
  };
}
