import type { StepItem } from './units.ts';

const CIRCLED_NUMBERS = [
  '①',
  '②',
  '③',
  '④',
  '⑤',
  '⑥',
  '⑦',
  '⑧',
  '⑨',
  '⑩',
] as const;

export function makeSteps(lines: readonly string[]): StepItem[] {
  return lines.map((line, idx) => {
    const prefix = CIRCLED_NUMBERS[idx] ?? `(${idx + 1})`;
    return { text: `${prefix} ${line}` };
  });
}

export interface CopyBlockOptions {
  title: string;
  formula: string;
  substitution: string;
  result: string;
  warnings?: readonly string[];
}

/**
 * 生成符合第 8 节规格的实验记录复制文本：
 * 【溶液配制 · 目标浓度求质量】
 * 公式: m = c × V × M
 * 代入: 0.010 mol/L × 0.050 L × 58.44 g/mol
 * 结果: 0.02922 g（29.22 mg）
 */
export function buildCopyText(opts: CopyBlockOptions): string {
  const lines = [
    `【${opts.title}】`,
    `公式: ${opts.formula}`,
    `代入: ${opts.substitution}`,
    `结果: ${opts.result}`,
  ];
  if (opts.warnings && opts.warnings.length > 0) {
    lines.push(`提示: ${opts.warnings.join('；')}`);
  }
  return lines.join('\n');
}
