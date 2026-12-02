import {
  BUFFER_PKA_FIXED_NOTE,
  BUFFER_PRESETS,
  calcBuffer,
  type BufferComponentSpec,
  type ReagentForm,
} from '../../core/buffer.ts';
import {
  errorResult,
  MOLAR_CONC_UNITS,
  parsePositiveNumber,
  parseRawNumber,
  VOLUME_UNITS,
  type MolarConcUnit,
  type VolumeUnit,
} from '../../core/units.ts';
import {
  createNumberField,
  createResultCard,
  el,
  nextId,
} from '../components.ts';

interface ComponentFormHandles {
  root: HTMLElement;
  setFromSpec(spec: BufferComponentSpec): void;
  readValidated():
    | { status: 'empty' }
    | { status: 'error'; message: string }
    | { status: 'ok'; spec: BufferComponentSpec };
}

function createComponentEditor(
  title: string,
  initial: BufferComponentSpec,
  onChange: () => void,
): ComponentFormHandles {
  const nameId = nextId('comp-name');
  const formId = nextId('comp-form');

  const nameInput = el('input', {
    id: nameId,
    className: 'field-select-standalone',
    type: 'text',
    value: initial.name,
  });
  nameInput.addEventListener('input', onChange);

  const formSelect = el(
    'select',
    { id: formId, className: 'field-select-standalone' },
    [
      el('option', { value: 'solid' }, ['固体']),
      el('option', { value: 'liquid' }, ['液体']),
    ],
  );
  formSelect.value = initial.form;

  const mField = createNumberField({
    label: '摩尔质量 M',
    fixedSuffix: 'g/mol',
    defaultValue: String(initial.molarMass),
    onChange,
  });

  const purityField = createNumberField({
    label: '纯度',
    fixedSuffix: '%',
    defaultValue: String(initial.purityPercent ?? 100),
    onChange,
  });

  const densityField = createNumberField({
    label: '液体密度 ρ',
    fixedSuffix: 'g/mL',
    defaultValue: initial.densityGPerMl !== undefined ? String(initial.densityGPerMl) : '1.0',
    onChange,
  });

  const updateLiquidVisibility = (): void => {
    densityField.root.style.display = formSelect.value === 'liquid' ? '' : 'none';
    if (formSelect.value !== 'liquid') {
      densityField.setError(null);
    }
  };

  formSelect.addEventListener('change', () => {
    updateLiquidVisibility();
    onChange();
  });
  updateLiquidVisibility();

  const root = el('div', { className: 'subpanel' }, [
    el('h3', { className: 'subpanel-title' }, [title]),
    el('div', { className: 'form-grid' }, [
      el('div', { className: 'field-group' }, [
        el('label', { className: 'field-label', for: nameId }, ['试剂名称']),
        nameInput,
      ]),
      el('div', { className: 'field-group' }, [
        el('label', { className: 'field-label', for: formId }, ['试剂形态']),
        formSelect,
      ]),
      mField.root,
      purityField.root,
      densityField.root,
    ]),
  ]);

  return {
    root,
    setFromSpec(spec: BufferComponentSpec) {
      nameInput.value = spec.name;
      formSelect.value = spec.form;
      mField.setValueRaw(String(spec.molarMass));
      purityField.setValueRaw(String(spec.purityPercent ?? 100));
      densityField.setValueRaw(
        spec.densityGPerMl !== undefined ? String(spec.densityGPerMl) : '1.0',
      );
      mField.setError(null);
      purityField.setError(null);
      densityField.setError(null);
      updateLiquidVisibility();
    },
    readValidated() {
      const form = formSelect.value as ReagentForm;
      const pM = parsePositiveNumber(mField.getValueRaw(), false);
      const pPurity = parsePositiveNumber(purityField.getValueRaw(), true);
      const pDensity =
        form === 'liquid'
          ? parsePositiveNumber(densityField.getValueRaw(), true)
          : ({ status: 'ok', value: 1 } as const);

      mField.setError(pM.status === 'error' ? pM.message : null);
      purityField.setError(
        pPurity.status === 'error'
          ? pPurity.message
          : pPurity.status === 'ok' && pPurity.value > 100
            ? '纯度不能超过 100%'
            : null,
      );
      if (form === 'liquid') {
        densityField.setError(pDensity.status === 'error' ? pDensity.message : null);
      }

      if (pM.status === 'error') return pM;
      if (pPurity.status === 'error') return pPurity;
      if (pPurity.status === 'ok' && pPurity.value > 100) {
        return { status: 'error', message: '纯度不能超过 100%' };
      }
      if (pDensity.status === 'error') return pDensity;

      if (
        pM.status === 'empty' ||
        pPurity.status === 'empty' ||
        pDensity.status === 'empty'
      ) {
        return { status: 'empty' };
      }

      return {
        status: 'ok',
        spec: {
          name: nameInput.value.trim() || title,
          molarMass: pM.value,
          form,
          purityPercent: pPurity.value,
          densityGPerMl: form === 'liquid' ? pDensity.value : undefined,
        },
      };
    },
  };
}

export function createBufferPanel(): HTMLElement {
  const defaultPreset = BUFFER_PRESETS[0]!;
  const resultCard = createResultCard();

  const presetId = nextId('buffer-preset');
  const presetSelect = el('select', {
    id: presetId,
    className: 'field-select-standalone',
  });
  for (const p of BUFFER_PRESETS) {
    presetSelect.appendChild(
      el('option', { value: p.id }, [
        p.id === 'custom' ? p.name : `${p.name} (pKa ${p.pKa})`,
      ]),
    );
  }

  const pHField = createNumberField({
    label: '目标 pH',
    placeholder: '例如 5.0',
    onChange: () => recompute(),
  });

  const pKaField = createNumberField({
    label: '体系 pKa (25 °C)',
    defaultValue: String(defaultPreset.pKa),
    placeholder: '例如 4.76',
    onChange: () => recompute(),
  });

  const totalConcField = createNumberField({
    label: '缓冲总浓度 C_total',
    units: MOLAR_CONC_UNITS,
    defaultUnit: 'mM',
    placeholder: '例如 100',
    onChange: () => recompute(),
  });

  const volumeField = createNumberField({
    label: '配制体积 V',
    units: VOLUME_UNITS,
    defaultUnit: 'mL',
    placeholder: '例如 100',
    onChange: () => recompute(),
  });

  const acidEditor = createComponentEditor('酸形式组分（共轭酸）', defaultPreset.acid, () =>
    recompute(),
  );
  const baseEditor = createComponentEditor('碱形式组分（共轭碱）', defaultPreset.base, () =>
    recompute(),
  );

  presetSelect.addEventListener('change', () => {
    const found = BUFFER_PRESETS.find((p) => p.id === presetSelect.value);
    if (found) {
      pKaField.setValueRaw(String(found.pKa));
      pKaField.setError(null);
      acidEditor.setFromSpec(found.acid);
      baseEditor.setFromSpec(found.base);
      recompute();
    }
  });

  function recompute(): void {
    const ppH = parseRawNumber(pHField.getValueRaw());
    const ppKa = parseRawNumber(pKaField.getValueRaw());
    const pConc = parsePositiveNumber(totalConcField.getValueRaw(), false);
    const pVol = parsePositiveNumber(volumeField.getValueRaw(), false);
    const pAcid = acidEditor.readValidated();
    const pBase = baseEditor.readValidated();

    const phRangeErr =
      ppH.status === 'ok' && (ppH.value < 0 || ppH.value > 14)
        ? '目标 pH 应在 0–14 范围内'
        : null;

    pHField.setError(ppH.status === 'error' ? ppH.message : phRangeErr);
    pKaField.setError(ppKa.status === 'error' ? ppKa.message : null);
    totalConcField.setError(pConc.status === 'error' ? pConc.message : null);
    volumeField.setError(pVol.status === 'error' ? pVol.message : null);

    if (ppH.status === 'error') {
      resultCard.showResult(errorResult(ppH.message));
      return;
    }
    if (phRangeErr) {
      resultCard.showResult(errorResult(phRangeErr));
      return;
    }
    if (ppKa.status === 'error') {
      resultCard.showResult(errorResult(ppKa.message));
      return;
    }
    if (pConc.status === 'error') {
      resultCard.showResult(errorResult(pConc.message));
      return;
    }
    if (pVol.status === 'error') {
      resultCard.showResult(errorResult(pVol.message));
      return;
    }
    if (pAcid.status === 'error') {
      resultCard.showResult(errorResult(pAcid.message));
      return;
    }
    if (pBase.status === 'error') {
      resultCard.showResult(errorResult(pBase.message));
      return;
    }

    if (
      ppH.status === 'empty' ||
      ppKa.status === 'empty' ||
      pConc.status === 'empty' ||
      pVol.status === 'empty' ||
      pAcid.status === 'empty' ||
      pBase.status === 'empty'
    ) {
      resultCard.showPlaceholder();
      return;
    }

    const res = calcBuffer({
      pH: ppH.value,
      pKa: ppKa.value,
      totalConc: { value: pConc.value, unit: totalConcField.getUnit() as MolarConcUnit },
      volume: { value: pVol.value, unit: volumeField.getUnit() as VolumeUnit },
      acid: pAcid.spec,
      base: pBase.spec,
    });
    resultCard.showResult(res);
  }

  const inputCard = el('div', { className: 'card' }, [
    el('div', { className: 'card-header' }, [
      el('div', {}, [
        el('h2', { className: 'card-title' }, ['缓冲液配制（共轭酸碱双组分混合）']),
        el('p', { className: 'card-desc' }, ['基于 Henderson-Hasselbalch 方程计算共轭酸与共轭碱的配比与用量']),
      ]),
    ]),
    el('div', { className: 'convention-box' }, [el('p', {}, [BUFFER_PKA_FIXED_NOTE])]),
    el('div', { className: 'form-grid' }, [
      el('div', { className: 'field-group' }, [
        el('label', { className: 'field-label', for: presetId }, ['缓冲体系预设']),
        presetSelect,
      ]),
      pKaField.root,
      pHField.root,
      totalConcField.root,
      volumeField.root,
    ]),
    el('div', { className: 'subpanel-grid' }, [acidEditor.root, baseEditor.root]),
  ]);

  return el('div', {}, [inputCard, resultCard.root]);
}
