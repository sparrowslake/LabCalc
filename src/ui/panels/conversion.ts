import {
  convertConcentration,
  convertDilutionFactorRatio,
  convertMassAmount,
  type AnyConcUnit,
} from '../../core/conversion.ts';
import {
  parseRatioDiluentParts,
  type RatioConvertMode,
} from '../../core/dilution.ts';
import {
  ALL_CONC_UNITS,
  AMOUNT_UNITS,
  errorResult,
  MASS_UNITS,
  parsePositiveNumber,
  PPM_ASSUMPTION_NOTE,
  type AmountUnit,
  type MassUnit,
} from '../../core/units.ts';
import {
  createCompoundMolarMassPicker,
  createDilutionConventionBox,
  createModeSwitch,
  createNumberField,
  createResultCard,
  el,
} from '../components.ts';

function createConcConversionCard(): HTMLElement {
  const resultCard = createResultCard('浓度换算结果');

  const valField = createNumberField({
    label: '输入浓度数值',
    units: ALL_CONC_UNITS,
    defaultUnit: 'mM',
    placeholder: '例如 10',
    hint: `ppm 结果统一${PPM_ASSUMPTION_NOTE}`,
    onChange: () => recompute(),
  });

  const compoundPicker = createCompoundMolarMassPicker({
    molarMassLabel: '摩尔质量 M（可选）',
    requiredHint: '留空时仅换算同族单位',
    onChange: () => recompute(),
  });

  function recompute(): void {
    const pVal = parsePositiveNumber(valField.getValueRaw(), false);
    const rawM = compoundPicker.molarMassField.getValueRaw();
    const pM = rawM.trim() === '' ? null : parsePositiveNumber(rawM, true);

    valField.setError(pVal.status === 'error' ? pVal.message : null);
    compoundPicker.molarMassField.setError(
      pM && pM.status === 'error' ? pM.message : null,
    );

    if (pVal.status === 'error') {
      resultCard.showResult(errorResult(pVal.message));
      return;
    }
    if (pM && pM.status === 'error') {
      resultCard.showResult(errorResult(pM.message));
      return;
    }
    if (pVal.status === 'empty') {
      resultCard.showPlaceholder();
      return;
    }

    const res = convertConcentration({
      value: pVal.value,
      unit: valField.getUnit() as AnyConcUnit,
      molarMass: pM && pM.status === 'ok' ? pM.value : undefined,
    });
    resultCard.showResult(res);
  }

  return el('div', { className: 'card' }, [
    el('div', { className: 'card-header' }, [
      el('div', {}, [
        el('h2', { className: 'card-title' }, ['1. 浓度换算（摩尔浓度 ↔ 质量浓度）']),
        el('p', { className: 'card-desc' }, [
          `支持 M / mM / µM / nM 与 mg/mL / µg/mL / g/L / %w/v / ppm 互转（ppm ${PPM_ASSUMPTION_NOTE}）`,
        ]),
      ]),
    ]),
    el('div', { className: 'form-grid' }, [valField.root]),
    el('div', { style: 'margin-top: 12px;' }, [compoundPicker.root]),
    el('div', { style: 'margin-top: 16px;' }, [resultCard.root]),
  ]);
}

function createMassAmountCard(): HTMLElement {
  let dir: 'massToAmount' | 'amountToMass' = 'massToAmount';
  const resultCard = createResultCard('质量 ↔ 物质的量换算结果');

  const massField = createNumberField({
    label: '质量 m',
    units: MASS_UNITS,
    defaultUnit: 'mg',
    placeholder: '例如 58.44',
    onChange: () => recompute(),
  });

  const amountField = createNumberField({
    label: '物质的量 n',
    units: AMOUNT_UNITS,
    defaultUnit: 'mmol',
    placeholder: '例如 1',
    onChange: () => recompute(),
  });

  const compoundPicker = createCompoundMolarMassPicker({
    molarMassLabel: '摩尔质量 M',
    onChange: () => recompute(),
  });

  const activeFieldHolder = el('div', { className: 'form-grid' }, [massField.root]);

  const dirSwitch = createModeSwitch<'massToAmount' | 'amountToMass'>(
    'mass-mol-dir',
    [
      { value: 'massToAmount', label: '已知质量 m → 求物质的量 n' },
      { value: 'amountToMass', label: '已知物质的量 n → 求质量 m' },
    ],
    dir,
    (selected) => {
      dir = selected;
      massField.setError(null);
      amountField.setError(null);
      activeFieldHolder.replaceChildren(
        dir === 'massToAmount' ? massField.root : amountField.root,
      );
      recompute();
    },
  );

  function recompute(): void {
    const activeField = dir === 'massToAmount' ? massField : amountField;
    const pVal = parsePositiveNumber(activeField.getValueRaw(), false);
    const pM = parsePositiveNumber(
      compoundPicker.molarMassField.getValueRaw(),
      dir === 'massToAmount',
    );

    activeField.setError(pVal.status === 'error' ? pVal.message : null);
    compoundPicker.molarMassField.setError(pM.status === 'error' ? pM.message : null);

    if (pVal.status === 'error') {
      resultCard.showResult(errorResult(pVal.message));
      return;
    }
    if (pM.status === 'error') {
      resultCard.showResult(errorResult(pM.message));
      return;
    }
    if (pVal.status === 'empty' || pM.status === 'empty') {
      resultCard.showPlaceholder();
      return;
    }

    const res = convertMassAmount({
      direction: dir,
      value: pVal.value,
      unit: activeField.getUnit() as MassUnit | AmountUnit,
      molarMass: pM.value,
    });
    resultCard.showResult(res);
  }

  return el('div', { className: 'card' }, [
    el('div', { className: 'card-header' }, [
      el('div', {}, [
        el('h2', { className: 'card-title' }, ['2. 质量 ↔ 物质的量']),
        el('p', { className: 'card-desc' }, ['通过摩尔质量 M 在 g / mg / µg 与 mol / mmol / µmol 之间互转']),
      ]),
    ]),
    dirSwitch,
    activeFieldHolder,
    el('div', { style: 'margin-top: 12px;' }, [compoundPicker.root]),
    el('div', { style: 'margin-top: 16px;' }, [resultCard.root]),
  ]);
}

function createRatioConversionCard(): HTMLElement {
  let mode: RatioConvertMode = 'fromFactor';
  const resultCard = createResultCard('稀释倍数 ↔ 比例换算结果');

  const factorField = createNumberField({
    label: '稀释倍数 n',
    fixedSuffix: '× (倍)',
    placeholder: '例如 10',
    onChange: () => recompute(),
  });

  const ratioField = createNumberField({
    label: '比例 1:m（母液 : 稀释液）',
    placeholder: '例如 1:9 或直接填 9',
    onChange: () => recompute(),
  });

  const fieldHolder = el('div', { className: 'form-grid' }, [factorField.root]);

  const modeSwitch = createModeSwitch<RatioConvertMode>(
    'conv-ratio-dir',
    [
      { value: 'fromFactor', label: '稀释倍数 n → 比例 1:m' },
      { value: 'fromRatio', label: '比例 1:m → 稀释倍数 n' },
    ],
    mode,
    (selected) => {
      mode = selected;
      factorField.setError(null);
      ratioField.setError(null);
      fieldHolder.replaceChildren(mode === 'fromFactor' ? factorField.root : ratioField.root);
      recompute();
    },
  );

  function recompute(): void {
    if (mode === 'fromFactor') {
      const p = parsePositiveNumber(factorField.getValueRaw(), false);
      if (p.status === 'empty') {
        factorField.setError(null);
        resultCard.showPlaceholder();
        return;
      }
      if (p.status === 'error') {
        factorField.setError(p.message);
        resultCard.showResult(errorResult(p.message));
        return;
      }
      if (p.value < 1) {
        const msg = '稀释倍数须大于或等于 1';
        factorField.setError(msg);
        resultCard.showResult(errorResult(msg));
        return;
      }
      factorField.setError(null);
      resultCard.showResult(convertDilutionFactorRatio({ mode: 'fromFactor', value: p.value }));
    } else {
      const p = parseRatioDiluentParts(ratioField.getValueRaw());
      if (p.status === 'empty') {
        ratioField.setError(null);
        resultCard.showPlaceholder();
        return;
      }
      if (p.status === 'error') {
        ratioField.setError(p.message);
        resultCard.showResult(errorResult(p.message));
        return;
      }
      ratioField.setError(null);
      resultCard.showResult(
        convertDilutionFactorRatio({ mode: 'fromRatio', value: p.diluentParts }),
      );
    }
  }

  return el('div', { className: 'card' }, [
    el('div', { className: 'card-header' }, [
      el('div', {}, [
        el('h2', { className: 'card-title' }, ['3. 稀释倍数 ↔ 比例']),
        el('p', { className: 'card-desc' }, ['严格按母液与稀释液份数约定进行双向换算']),
      ]),
    ]),
    createDilutionConventionBox(),
    modeSwitch,
    fieldHolder,
    el('div', { style: 'margin-top: 16px;' }, [resultCard.root]),
  ]);
}

export function createConversionPanel(): HTMLElement {
  return el('div', {}, [
    createConcConversionCard(),
    createMassAmountCard(),
    createRatioConversionCard(),
  ]);
}
