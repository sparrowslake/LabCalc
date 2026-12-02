import {
  calcDilutionRatio,
  calcSerialDilution,
  calcSingleDilution,
  parseRatioDiluentParts,
  parseTargetList,
  type ConcUnit,
  type DilutionUnknown,
  type RatioConvertMode,
} from '../../core/dilution.ts';
import {
  ALL_CONC_UNITS,
  errorResult,
  parsePositiveNumber,
  VOLUME_UNITS,
  type VolumeUnit,
} from '../../core/units.ts';
import {
  createCopyButton,
  createDilutionConventionBox,
  createModeSwitch,
  createNumberField,
  createResultCard,
  el,
  nextId,
} from '../components.ts';

type DilutionTabMode = 'single' | 'serial' | 'ratio';

export function createDilutionPanel(): HTMLElement {
  let activeMode: DilutionTabMode = 'single';

  const resultCard = createResultCard();
  const modeBody = el('div', {});

  // -------- 模式 1：单步稀释 --------
  const solveSelectId = nextId('solve-for');
  const solveSelect = el(
    'select',
    { id: solveSelectId, className: 'field-select-standalone' },
    [
      el('option', { value: 'V1' }, ['求所需母液体积 V₁（默认）']),
      el('option', { value: 'V2' }, ['求最终总体积 V₂']),
      el('option', { value: 'C2' }, ['求稀释后浓度 C₂']),
      el('option', { value: 'C1' }, ['求所需母液浓度 C₁']),
    ],
  );

  const c1Field = createNumberField({
    label: '母液浓度 C₁',
    units: ALL_CONC_UNITS,
    defaultUnit: 'M',
    placeholder: '例如 1',
    onChange: () => recompute(),
  });
  const v1Field = createNumberField({
    label: '母液体积 V₁',
    units: VOLUME_UNITS,
    defaultUnit: 'mL',
    placeholder: '例如 10',
    onChange: () => recompute(),
  });
  const c2Field = createNumberField({
    label: '目标浓度 C₂',
    units: ALL_CONC_UNITS,
    defaultUnit: 'M',
    placeholder: '例如 0.1',
    onChange: () => recompute(),
  });
  const v2Field = createNumberField({
    label: '最终体积 V₂',
    units: VOLUME_UNITS,
    defaultUnit: 'mL',
    placeholder: '例如 100',
    onChange: () => recompute(),
  });

  const singleFieldsGrid = el('div', { className: 'form-grid' });

  function syncSingleFieldsVisibility(): void {
    const target = solveSelect.value as DilutionUnknown;
    singleFieldsGrid.replaceChildren(
      el('div', { className: 'field-group' }, [
        el('label', { className: 'field-label', for: solveSelectId }, ['求解目标']),
        solveSelect,
      ]),
    );
    for (const [key, handle] of [
      ['C1', c1Field],
      ['V1', v1Field],
      ['C2', c2Field],
      ['V2', v2Field],
    ] as const) {
      handle.setError(null);
      if (key !== target) {
        singleFieldsGrid.appendChild(handle.root);
      }
    }
  }

  solveSelect.addEventListener('change', () => {
    syncSingleFieldsVisibility();
    recompute();
  });
  syncSingleFieldsVisibility();

  // -------- 模式 2：系列标准曲线 --------
  const stockConcField = createNumberField({
    label: '储备液浓度 C_s',
    fixedSuffix: 'mM',
    placeholder: '例如 10',
    onChange: () => recompute(),
  });
  const finalVolField = createNumberField({
    label: '每管终体积 V_f',
    fixedSuffix: 'mL',
    placeholder: '例如 10',
    onChange: () => recompute(),
  });
  const targetsId = nextId('serial-targets');
  const targetsErrId = `${targetsId}-err`;
  const targetsTextarea = el('textarea', {
    id: targetsId,
    className: 'field-textarea',
    placeholder: '输入各管目标浓度 (mM)，用逗号或换行分隔，支持科学计数法，如：\n0, 0.1, 0.5, 1, 2, 5',
    'aria-describedby': targetsErrId,
  });
  const targetsErrorEl = el('div', {
    id: targetsErrId,
    className: 'field-error',
    role: 'alert',
  });
  targetsTextarea.addEventListener('input', () => recompute());

  const serialWrap = el('div', { className: 'form-grid' }, [
    stockConcField.root,
    finalVolField.root,
    el('div', { className: 'field-group full-width' }, [
      el('label', { className: 'field-label', for: targetsId }, [
        '目标浓度列表 (mM，逗号或换行分隔)',
      ]),
      targetsTextarea,
      targetsErrorEl,
    ]),
  ]);

  // -------- 模式 3：稀释倍数与比例 --------
  let ratioDir: RatioConvertMode = 'fromFactor';
  const factorField = createNumberField({
    label: '稀释倍数 n',
    fixedSuffix: '× (倍)',
    placeholder: '例如 10',
    onChange: () => recompute(),
  });
  const ratioField = createNumberField({
    label: '稀释比例 1:m（母液 : 稀释液）',
    placeholder: '例如 1:9 或直接填 9',
    hint: '可输入「1:9」或稀释液份数「9」',
    onChange: () => recompute(),
  });

  const ratioInputHolder = el('div', { className: 'form-grid' }, [factorField.root]);
  const ratioDirSwitch = createModeSwitch<RatioConvertMode>(
    'ratio-dir',
    [
      { value: 'fromFactor', label: '已知稀释倍数 n → 求比例 1:m' },
      { value: 'fromRatio', label: '已知比例 1:m → 求稀释倍数 n' },
    ],
    ratioDir,
    (dir) => {
      ratioDir = dir;
      factorField.setError(null);
      ratioField.setError(null);
      ratioInputHolder.replaceChildren(dir === 'fromFactor' ? factorField.root : ratioField.root);
      recompute();
    },
  );

  const ratioWrap = el('div', {}, [
    createDilutionConventionBox(),
    ratioDirSwitch,
    ratioInputHolder,
  ]);

  function renderActiveMode(): void {
    modeBody.replaceChildren();
    if (activeMode === 'single') {
      modeBody.appendChild(singleFieldsGrid);
    } else if (activeMode === 'serial') {
      modeBody.appendChild(serialWrap);
    } else {
      modeBody.appendChild(ratioWrap);
    }
  }

  function recompute(): void {
    if (activeMode === 'single') {
      const target = solveSelect.value as DilutionUnknown;
      const denomKey: DilutionUnknown =
        target === 'V1' ? 'C1' : target === 'V2' ? 'C2' : target === 'C2' ? 'V2' : 'V1';

      const entries = (
        [
          ['C1', c1Field],
          ['V1', v1Field],
          ['C2', c2Field],
          ['V2', v2Field],
        ] as const
      ).filter(([k]) => k !== target);

      let firstError: string | null = null;
      let anyEmpty = false;
      const values: Partial<Record<DilutionUnknown, number>> = {};

      for (const [k, handle] of entries) {
        const parsed = parsePositiveNumber(handle.getValueRaw(), k === denomKey);
        handle.setError(parsed.status === 'error' ? parsed.message : null);
        if (parsed.status === 'error' && !firstError) {
          firstError = parsed.message;
        } else if (parsed.status === 'empty') {
          anyEmpty = true;
        } else if (parsed.status === 'ok') {
          values[k] = parsed.value;
        }
      }

      if (firstError) {
        resultCard.showResult(errorResult(firstError));
        return;
      }
      if (anyEmpty) {
        resultCard.showPlaceholder();
        return;
      }

      const res = calcSingleDilution({
        solveFor: target,
        c1:
          values.C1 !== undefined
            ? { value: values.C1, unit: c1Field.getUnit() as ConcUnit }
            : undefined,
        v1:
          values.V1 !== undefined
            ? { value: values.V1, unit: v1Field.getUnit() as VolumeUnit }
            : undefined,
        c2:
          values.C2 !== undefined
            ? { value: values.C2, unit: c2Field.getUnit() as ConcUnit }
            : undefined,
        v2:
          values.V2 !== undefined
            ? { value: values.V2, unit: v2Field.getUnit() as VolumeUnit }
            : undefined,
      });
      resultCard.showResult(res);
      return;
    }

    if (activeMode === 'serial') {
      const pStock = parsePositiveNumber(stockConcField.getValueRaw(), true);
      const pVol = parsePositiveNumber(finalVolField.getValueRaw(), false);
      const pTargets = parseTargetList(targetsTextarea.value);

      stockConcField.setError(pStock.status === 'error' ? pStock.message : null);
      finalVolField.setError(pVol.status === 'error' ? pVol.message : null);
      targetsErrorEl.textContent = pTargets.status === 'error' ? pTargets.message : '';
      if (pTargets.status === 'error') {
        targetsTextarea.setAttribute('aria-invalid', 'true');
      } else {
        targetsTextarea.removeAttribute('aria-invalid');
      }

      if (pStock.status === 'error') {
        resultCard.showResult(errorResult(pStock.message));
        return;
      }
      if (pVol.status === 'error') {
        resultCard.showResult(errorResult(pVol.message));
        return;
      }
      if (pTargets.status === 'error') {
        resultCard.showResult(errorResult(pTargets.message));
        return;
      }
      if (
        pStock.status === 'empty' ||
        pVol.status === 'empty' ||
        pTargets.status === 'empty'
      ) {
        resultCard.showPlaceholder();
        return;
      }

      const res = calcSerialDilution({
        stockConcMm: pStock.value,
        finalVolMl: pVol.value,
        targetsRaw: targetsTextarea.value,
      });

      if (res.error) {
        targetsErrorEl.textContent = res.error;
        targetsTextarea.setAttribute('aria-invalid', 'true');
        resultCard.showResult(res);
        return;
      }

      const thead = el('thead', {}, [
        el('tr', {}, [
          el('th', {}, ['管号']),
          el('th', {}, ['目标浓度 (mM)']),
          el('th', {}, ['移液体积 (µL)']),
          el('th', {}, ['稀释液体积 (µL)']),
          el('th', {}, ['稀释倍数']),
        ]),
      ]);
      const tbody = el('tbody');
      for (const r of res.rows) {
        const warnRow = r.stockVolUl > 0 && r.stockVolUl < 10;
        tbody.appendChild(
          el('tr', warnRow ? { className: 'row-warn' } : undefined, [
            el('td', {}, [String(r.tubeIndex)]),
            el('td', {}, [r.targetConcFormatted]),
            el('td', {}, [r.stockVolFormatted]),
            el('td', {}, [r.diluentVolFormatted]),
            el('td', {}, [r.dilutionFactorFormatted]),
          ]),
        );
      }
      const tableNode = el('div', { className: 'table-wrap' }, [
        el('table', { className: 'data-table' }, [thead, tbody]),
      ]);
      const copyTsvBtn = createCopyButton('复制表格（TSV）', () => res.tsv);
      resultCard.showResult(res, tableNode, [copyTsvBtn]);
      return;
    }

    // activeMode === 'ratio'
    if (ratioDir === 'fromFactor') {
      const pFactor = parsePositiveNumber(factorField.getValueRaw(), false);
      if (pFactor.status === 'empty') {
        factorField.setError(null);
        resultCard.showPlaceholder();
        return;
      }
      if (pFactor.status === 'error') {
        factorField.setError(pFactor.message);
        resultCard.showResult(errorResult(pFactor.message));
        return;
      }
      if (pFactor.value < 1) {
        const msg = '稀释倍数须大于或等于 1';
        factorField.setError(msg);
        resultCard.showResult(errorResult(msg));
        return;
      }
      factorField.setError(null);
      resultCard.showResult(calcDilutionRatio({ mode: 'fromFactor', value: pFactor.value }));
    } else {
      const pRatio = parseRatioDiluentParts(ratioField.getValueRaw());
      if (pRatio.status === 'empty') {
        ratioField.setError(null);
        resultCard.showPlaceholder();
        return;
      }
      if (pRatio.status === 'error') {
        ratioField.setError(pRatio.message);
        resultCard.showResult(errorResult(pRatio.message));
        return;
      }
      ratioField.setError(null);
      resultCard.showResult(calcDilutionRatio({ mode: 'fromRatio', value: pRatio.diluentParts }));
    }
  }

  const modeSwitch = createModeSwitch<DilutionTabMode>(
    'dilution-mode',
    [
      { value: 'single', label: '单步稀释' },
      { value: 'serial', label: '系列标准曲线' },
      { value: 'ratio', label: '稀释倍数与比例' },
    ],
    activeMode,
    (selected) => {
      activeMode = selected;
      renderActiveMode();
      recompute();
    },
  );

  renderActiveMode();

  const inputCard = el('div', { className: 'card' }, [
    el('div', { className: 'card-header' }, [
      el('div', {}, [
        el('h2', { className: 'card-title' }, ['稀释与标准曲线']),
        el('p', { className: 'card-desc' }, ['单步 C₁V₁ = C₂V₂ 求解、多管标准曲线配制表（支持粘贴至 Excel）与比例换算']),
      ]),
    ]),
    modeSwitch,
    modeBody,
  ]);

  return el('div', {}, [inputCard, resultCard.root]);
}
