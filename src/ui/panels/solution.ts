import {
  calcConcToMass,
  calcLiquidReagent,
  calcMassToConc,
  type SolutionMode,
} from '../../core/solution.ts';
import {
  DIVIDE_BY_ZERO_ERROR,
  errorResult,
  MASS_UNITS,
  MOLAR_CONC_UNITS,
  parsePositiveNumber,
  VOLUME_UNITS,
  type MassUnit,
  type MolarConcUnit,
  type VolumeUnit,
} from '../../core/units.ts';
import {
  createCompoundMolarMassPicker,
  createModeSwitch,
  createNumberField,
  createResultCard,
  el,
} from '../components.ts';

export function createSolutionPanel(): HTMLElement {
  let mode: SolutionMode = 'concToMass';

  const resultCard = createResultCard();

  const massField = createNumberField({
    label: '称取溶质质量 m',
    units: MASS_UNITS,
    defaultUnit: 'g',
    placeholder: '例如 5.844',
    onChange: () => recompute(),
  });

  const concField = createNumberField({
    label: '目标摩尔浓度 c',
    units: MOLAR_CONC_UNITS,
    defaultUnit: 'mM',
    placeholder: '例如 10',
    onChange: () => recompute(),
  });

  const volumeField = createNumberField({
    label: '目标定容体积 V',
    units: VOLUME_UNITS,
    defaultUnit: 'mL',
    placeholder: '例如 50',
    onChange: () => recompute(),
  });

  const purityField = createNumberField({
    label: '试剂纯度',
    fixedSuffix: '%',
    defaultValue: '100',
    placeholder: '默认 100',
    onChange: () => recompute(),
  });

  const densityField = createNumberField({
    label: '液体试剂密度 ρ',
    fixedSuffix: 'g/mL',
    placeholder: '例如 1.19',
    onChange: () => recompute(),
  });

  const compoundPicker = createCompoundMolarMassPicker({
    molarMassLabel: '摩尔质量 M',
    onChange: () => recompute(),
    onLiquidPreset: (preset) => {
      if (mode === 'liquidReagent') {
        purityField.setValueRaw(String(preset.purityPercent));
        densityField.setValueRaw(String(preset.densityGPerMl));
        purityField.setError(null);
        densityField.setError(null);
      }
    },
  });

  const dynamicGrid = el('div', { className: 'form-grid' });

  function renderFieldsForMode(): void {
    dynamicGrid.replaceChildren();
    massField.setError(null);
    concField.setError(null);
    volumeField.setError(null);
    purityField.setError(null);
    densityField.setError(null);
    compoundPicker.molarMassField.setError(null);

    if (mode === 'massToConc') {
      dynamicGrid.append(massField.root, volumeField.root, purityField.root);
    } else if (mode === 'concToMass') {
      dynamicGrid.append(concField.root, volumeField.root, purityField.root);
    } else {
      dynamicGrid.append(concField.root, volumeField.root, purityField.root, densityField.root);
    }
  }

  function recompute(): void {
    const mmField = compoundPicker.molarMassField;

    if (mode === 'massToConc') {
      const pMass = parsePositiveNumber(massField.getValueRaw(), false);
      const pVol = parsePositiveNumber(volumeField.getValueRaw(), true);
      const pM = parsePositiveNumber(mmField.getValueRaw(), true);
      const pPurity = parsePositiveNumber(purityField.getValueRaw(), false);

      massField.setError(pMass.status === 'error' ? pMass.message : null);
      volumeField.setError(pVol.status === 'error' ? pVol.message : null);
      mmField.setError(pM.status === 'error' ? pM.message : null);
      purityField.setError(
        pPurity.status === 'error'
          ? pPurity.message
          : pPurity.status === 'ok' && pPurity.value > 100
            ? '纯度不能超过 100%'
            : null,
      );

      const firstErr = [pMass, pVol, pM, pPurity].find((p) => p.status === 'error');
      if (firstErr && firstErr.status === 'error') {
        resultCard.showResult(errorResult(firstErr.message));
        return;
      }
      if (pPurity.status === 'ok' && pPurity.value > 100) {
        resultCard.showResult(errorResult('纯度不能超过 100%'));
        return;
      }
      if (
        pMass.status !== 'ok' ||
        pVol.status !== 'ok' ||
        pM.status !== 'ok' ||
        pPurity.status !== 'ok'
      ) {
        resultCard.showPlaceholder();
        return;
      }

      const res = calcMassToConc({
        mass: { value: pMass.value, unit: massField.getUnit() as MassUnit },
        volume: { value: pVol.value, unit: volumeField.getUnit() as VolumeUnit },
        molarMass: pM.value,
        purityPercent: pPurity.value,
      });
      resultCard.showResult(res);
      return;
    }

    if (mode === 'concToMass') {
      const pConc = parsePositiveNumber(concField.getValueRaw(), false);
      const pVol = parsePositiveNumber(volumeField.getValueRaw(), false);
      const pM = parsePositiveNumber(mmField.getValueRaw(), false);
      const pPurity = parsePositiveNumber(purityField.getValueRaw(), true);

      concField.setError(pConc.status === 'error' ? pConc.message : null);
      volumeField.setError(pVol.status === 'error' ? pVol.message : null);
      mmField.setError(pM.status === 'error' ? pM.message : null);
      purityField.setError(
        pPurity.status === 'error'
          ? pPurity.message
          : pPurity.status === 'ok' && pPurity.value > 100
            ? '纯度不能超过 100%'
            : null,
      );

      const firstErr = [pConc, pVol, pM, pPurity].find((p) => p.status === 'error');
      if (firstErr && firstErr.status === 'error') {
        resultCard.showResult(errorResult(firstErr.message));
        return;
      }
      if (pPurity.status === 'ok' && pPurity.value > 100) {
        resultCard.showResult(errorResult('纯度不能超过 100%'));
        return;
      }
      if (
        pConc.status !== 'ok' ||
        pVol.status !== 'ok' ||
        pM.status !== 'ok' ||
        pPurity.status !== 'ok'
      ) {
        resultCard.showPlaceholder();
        return;
      }

      const res = calcConcToMass({
        conc: { value: pConc.value, unit: concField.getUnit() as MolarConcUnit },
        volume: { value: pVol.value, unit: volumeField.getUnit() as VolumeUnit },
        molarMass: pM.value,
        purityPercent: pPurity.value,
      });
      resultCard.showResult(res);
      return;
    }

    // mode === 'liquidReagent'
    const pConc = parsePositiveNumber(concField.getValueRaw(), false);
    const pVol = parsePositiveNumber(volumeField.getValueRaw(), false);
    const pM = parsePositiveNumber(mmField.getValueRaw(), false);
    const pPurity = parsePositiveNumber(purityField.getValueRaw(), true);
    const pDensity = parsePositiveNumber(densityField.getValueRaw(), true);

    concField.setError(pConc.status === 'error' ? pConc.message : null);
    volumeField.setError(pVol.status === 'error' ? pVol.message : null);
    mmField.setError(pM.status === 'error' ? pM.message : null);
    purityField.setError(
      pPurity.status === 'error'
        ? pPurity.message
        : pPurity.status === 'ok' && pPurity.value > 100
          ? '纯度不能超过 100%'
          : null,
    );
    densityField.setError(pDensity.status === 'error' ? pDensity.message : null);

    // 优先报告除数为 0
    const allParsed = [pConc, pVol, pM, pPurity, pDensity];
    const zeroErr = allParsed.find(
      (p) => p.status === 'error' && p.message === DIVIDE_BY_ZERO_ERROR,
    );
    if (zeroErr && zeroErr.status === 'error') {
      resultCard.showResult(errorResult(zeroErr.message));
      return;
    }
    const firstErr = allParsed.find((p) => p.status === 'error');
    if (firstErr && firstErr.status === 'error') {
      resultCard.showResult(errorResult(firstErr.message));
      return;
    }
    if (pPurity.status === 'ok' && pPurity.value > 100) {
      resultCard.showResult(errorResult('纯度不能超过 100%'));
      return;
    }
    if (allParsed.some((p) => p.status === 'empty')) {
      resultCard.showPlaceholder();
      return;
    }
    if (
      pConc.status !== 'ok' ||
      pVol.status !== 'ok' ||
      pM.status !== 'ok' ||
      pPurity.status !== 'ok' ||
      pDensity.status !== 'ok'
    ) {
      return;
    }

    const res = calcLiquidReagent({
      conc: { value: pConc.value, unit: concField.getUnit() as MolarConcUnit },
      volume: { value: pVol.value, unit: volumeField.getUnit() as VolumeUnit },
      molarMass: pM.value,
      purityPercent: pPurity.value,
      densityGPerMl: pDensity.value,
    });
    resultCard.showResult(res);
  }

  const modeSwitch = createModeSwitch<SolutionMode>(
    'solution-mode',
    [
      { value: 'concToMass', label: '目标浓度求质量' },
      { value: 'massToConc', label: '已知质量求浓度' },
      { value: 'liquidReagent', label: '液体试剂配制' },
    ],
    mode,
    (selected) => {
      mode = selected;
      renderFieldsForMode();
      recompute();
    },
  );

  renderFieldsForMode();

  const inputCard = el('div', { className: 'card' }, [
    el('div', { className: 'card-header' }, [
      el('div', {}, [
        el('h2', { className: 'card-title' }, ['溶液配制计算']),
        el('p', { className: 'card-desc' }, ['支持固体称量、已知称样量反推浓度及浓酸等液体试剂体积折算']),
      ]),
    ]),
    modeSwitch,
    compoundPicker.root,
    el('div', { style: 'margin-top: 14px;' }, [dynamicGrid]),
  ]);

  return el('div', {}, [inputCard, resultCard.root]);
}
