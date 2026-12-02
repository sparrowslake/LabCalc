export const WATER_MOLAR_MASS = 18.015;

export interface CompoundEntry {
  id: string;
  name: string;
  formula: string;
  /** 无水分子量 (g/mol) */
  anhydrousM: number;
  /** 常见结晶水数目列表（0 表示无水） */
  commonHydrates: readonly number[];
  /** 若为常用液体试剂，提供默认纯度(%)与密度(g/mL) */
  liquidPreset?: {
    purityPercent: number;
    densityGPerMl: number;
  };
}

export const COMPOUNDS: readonly CompoundEntry[] = [
  {
    id: 'nacl',
    name: '氯化钠',
    formula: 'NaCl',
    anhydrousM: 58.44,
    commonHydrates: [0],
  },
  {
    id: 'kcl',
    name: '氯化钾',
    formula: 'KCl',
    anhydrousM: 74.55,
    commonHydrates: [0],
  },
  {
    id: 'cacl2',
    name: '氯化钙',
    formula: 'CaCl₂',
    anhydrousM: 110.98,
    commonHydrates: [0, 2, 6],
  },
  {
    id: 'mgcl2',
    name: '氯化镁',
    formula: 'MgCl₂',
    anhydrousM: 95.21,
    commonHydrates: [0, 6],
  },
  {
    id: 'mgso4',
    name: '硫酸镁',
    formula: 'MgSO₄',
    anhydrousM: 120.37,
    commonHydrates: [0, 7],
  },
  {
    id: 'cuso4',
    name: '硫酸铜',
    formula: 'CuSO₄',
    anhydrousM: 159.61,
    commonHydrates: [0, 5],
  },
  {
    id: 'glucose',
    name: '葡萄糖',
    formula: 'C₆H₁₂O₆',
    anhydrousM: 180.16,
    commonHydrates: [0, 1],
  },
  {
    id: 'sucrose',
    name: '蔗糖',
    formula: 'C₁₂H₂₂O₁₁',
    anhydrousM: 342.3,
    commonHydrates: [0],
  },
  {
    id: 'naoh',
    name: '氢氧化钠',
    formula: 'NaOH',
    anhydrousM: 40.0,
    commonHydrates: [0],
  },
  {
    id: 'koh',
    name: '氢氧化钾',
    formula: 'KOH',
    anhydrousM: 56.11,
    commonHydrates: [0],
  },
  {
    id: 'nah2po4',
    name: '磷酸二氢钠',
    formula: 'NaH₂PO₄',
    anhydrousM: 119.98,
    commonHydrates: [0, 1, 2],
  },
  {
    id: 'na2hpo4',
    name: '磷酸氢二钠',
    formula: 'Na₂HPO₄',
    anhydrousM: 141.96,
    commonHydrates: [0, 2, 7, 12],
  },
  {
    id: 'kh2po4',
    name: '磷酸二氢钾',
    formula: 'KH₂PO₄',
    anhydrousM: 136.09,
    commonHydrates: [0],
  },
  {
    id: 'naoac',
    name: '醋酸钠',
    formula: 'CH₃COONa',
    anhydrousM: 82.03,
    commonHydrates: [0, 3],
  },
  {
    id: 'nahco3',
    name: '碳酸氢钠',
    formula: 'NaHCO₃',
    anhydrousM: 84.01,
    commonHydrates: [0],
  },
  {
    id: 'na2co3',
    name: '碳酸钠',
    formula: 'Na₂CO₃',
    anhydrousM: 105.99,
    commonHydrates: [0, 10],
  },
  {
    id: 'tris',
    name: 'Tris 碱',
    formula: 'C₄H₁₁NO₃',
    anhydrousM: 121.14,
    commonHydrates: [0],
  },
  {
    id: 'tris_hcl',
    name: 'Tris-HCl',
    formula: 'C₄H₁₁NO₃·HCl',
    anhydrousM: 157.6,
    commonHydrates: [0],
  },
  {
    id: 'hepes',
    name: 'HEPES 游离酸',
    formula: 'C₈H₁₈N₂O₄S',
    anhydrousM: 238.3,
    commonHydrates: [0],
  },
  {
    id: 'edta_na2',
    name: 'EDTA 二钠盐',
    formula: 'C₁₀H₁₄N₂Na₂O₈',
    anhydrousM: 336.21,
    commonHydrates: [0, 2],
  },
  {
    id: 'hcl',
    name: '浓盐酸 (37%)',
    formula: 'HCl',
    anhydrousM: 36.46,
    commonHydrates: [0],
    liquidPreset: {
      purityPercent: 37,
      densityGPerMl: 1.19,
    },
  },
  {
    id: 'acetic_acid',
    name: '冰醋酸',
    formula: 'CH₃COOH',
    anhydrousM: 60.05,
    commonHydrates: [0],
    liquidPreset: {
      purityPercent: 99.7,
      densityGPerMl: 1.049,
    },
  },
  {
    id: 'h2so4',
    name: '浓硫酸 (98%)',
    formula: 'H₂SO₄',
    anhydrousM: 98.08,
    commonHydrates: [0],
    liquidPreset: {
      purityPercent: 98,
      densityGPerMl: 1.84,
    },
  },
];

/**
 * 计算水合物摩尔质量：M_hydrate = M_anhydrous + n × 18.015（n 为整数 0–12）
 */
export function calcHydrateMolarMass(anhydrousM: number, waterCount: number): number {
  if (!Number.isInteger(waterCount) || waterCount < 0 || waterCount > 12) {
    throw new Error('结晶水数目 n 须为 0–12 的整数');
  }
  return Number((anhydrousM + waterCount * WATER_MOLAR_MASS).toFixed(6));
}

export function findCompoundById(id: string): CompoundEntry | undefined {
  return COMPOUNDS.find((c) => c.id === id);
}

export function formatHydrateSuffix(waterCount: number): string {
  if (waterCount <= 0) return '无水';
  if (waterCount === 1) return '·H₂O';
  return `·${waterCount}H₂O`;
}
