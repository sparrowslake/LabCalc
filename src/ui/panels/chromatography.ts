import {
  calcPlateNumber,
  calcResolution,
  calcRetentionFactor,
  calcTailingFactor,
  TAILING_FACTOR_USP_HINT,
  type PeakWidthMethod,
} from '../../core/chromatography.ts';
import {
  errorResult,
  parsePositiveNumber,
  TIME_UNITS,
  type TimeUnit,
} from '../../core/units.ts';
import {
  createModeSwitch,
  createNumberField,
  createResultCard,
  el,
  nextId,
} from '../components.ts';

function createTimeUnitSelect(onChange: () => void): {
  root: HTMLElement;
  getUnit: () => TimeUnit;
} {
  const id = nextId('chrom-time-unit');
  const sel = el('select', { id, className: 'field-select-standalone' });
  for (const u of TIME_UNITS) {
    sel.appendChild(el('option', { value: u }, [u === 'min' ? '分钟 (min)' : '秒 (s)']));
  }
  sel.value = 'min';
  sel.addEventListener('change', onChange);
  return {
    root: el('div', { className: 'field-group' }, [
      el('label', { className: 'field-label', for: id }, ['本卡时间单位（计算前统一折算为 s）']),
      sel,
    ]),
    getUnit: () => sel.value as TimeUnit,
  };
}

function createPlateNumberCard(): HTMLElement {
  let method: PeakWidthMethod = 'baseline';
  const resultCard = createResultCard('理论塔板数计算结果');

  const timeUnitCtrl = createTimeUnitSelect(() => {
    syncSuffixes();
    recompute();
  });

  let tRSuffix = el('span', { className: 'field-suffix' }, ['min']);
  let wSuffix = el('span', { className: 'field-suffix' }, ['min']);

  const tRField = createNumberField({
    label: '保留时间 tR',
    fixedSuffix: 'min',
    placeholder: '例如 5.0',
    onChange: () => recompute(),
  });
  const widthField = createNumberField({
    label: '峰宽（基线 W 或半高 W½）',
    fixedSuffix: 'min',
    placeholder: '例如 0.20',
    onChange: () => recompute(),
  });

  function syncSuffixes(): void {
    const u = timeUnitCtrl.getUnit();
    tRSuffix = tRField.root.querySelector('.field-suffix') as HTMLSpanElement;
    wSuffix = widthField.root.querySelector('.field-suffix') as HTMLSpanElement;
    if (tRSuffix) tRSuffix.textContent = u;
    if (wSuffix) wSuffix.textContent = u;
  }

  const methodSwitch = createModeSwitch<PeakWidthMethod>(
    'plate-method',
    [
      { value: 'baseline', label: '基线峰宽法 N = 16 × (tR / W)²' },
      { value: 'halfHeight', label: '半高峰宽法 N = 5.54 × (tR / W½)²' },
    ],
    method,
    (selected) => {
      method = selected;
      recompute();
    },
  );

  function recompute(): void {
    const ptR = parsePositiveNumber(tRField.getValueRaw(), false);
    const pW = parsePositiveNumber(widthField.getValueRaw(), true);

    tRField.setError(ptR.status === 'error' ? ptR.message : null);
    widthField.setError(pW.status === 'error' ? pW.message : null);

    if (ptR.status === 'error') {
      resultCard.showResult(errorResult(ptR.message));
      return;
    }
    if (pW.status === 'error') {
      resultCard.showResult(errorResult(pW.message));
      return;
    }
    if (ptR.status === 'empty' || pW.status === 'empty') {
      resultCard.showPlaceholder();
      return;
    }

    resultCard.showResult(
      calcPlateNumber({
        method,
        tR: ptR.value,
        width: pW.value,
        timeUnit: timeUnitCtrl.getUnit(),
      }),
    );
  }

  return el('div', { className: 'card' }, [
    el('div', { className: 'card-header' }, [
      el('div', {}, [
        el('h2', { className: 'card-title' }, ['1. 理论塔板数 N']),
        el('p', { className: 'card-desc' }, ['可选基线峰宽 W 或半高峰宽 W½ 公式，输出保留 4 位有效数字']),
      ]),
    ]),
    methodSwitch,
    el('div', { className: 'form-grid' }, [
      timeUnitCtrl.root,
      tRField.root,
      widthField.root,
    ]),
    el('div', { style: 'margin-top: 16px;' }, [resultCard.root]),
  ]);
}

function createResolutionCard(): HTMLElement {
  let method: PeakWidthMethod = 'baseline';
  const resultCard = createResultCard('分离度计算结果');

  const timeUnitCtrl = createTimeUnitSelect(() => {
    syncSuffixes();
    recompute();
  });

  const t1Field = createNumberField({
    label: '前峰保留时间 t₁',
    fixedSuffix: 'min',
    placeholder: '例如 4.0',
    onChange: () => recompute(),
  });
  const t2Field = createNumberField({
    label: '后峰保留时间 t₂',
    fixedSuffix: 'min',
    placeholder: '例如 5.0',
    onChange: () => recompute(),
  });
  const w1Field = createNumberField({
    label: '前峰峰宽 w₁ / w½₁',
    fixedSuffix: 'min',
    placeholder: '例如 0.20',
    onChange: () => recompute(),
  });
  const w2Field = createNumberField({
    label: '后峰峰宽 w₂ / w½₂',
    fixedSuffix: 'min',
    placeholder: '例如 0.25',
    onChange: () => recompute(),
  });

  function syncSuffixes(): void {
    const u = timeUnitCtrl.getUnit();
    for (const f of [t1Field, t2Field, w1Field, w2Field]) {
      const suf = f.root.querySelector('.field-suffix');
      if (suf) suf.textContent = u;
    }
  }

  const methodSwitch = createModeSwitch<PeakWidthMethod>(
    'rs-method',
    [
      { value: 'baseline', label: '基线峰宽法 Rs = 2(t₂ − t₁) / (w₁ + w₂)' },
      { value: 'halfHeight', label: '半高峰宽法 Rs = 1.18(t₂ − t₁) / (w½₁ + w½₂)' },
    ],
    method,
    (selected) => {
      method = selected;
      recompute();
    },
  );

  function recompute(): void {
    const pt1 = parsePositiveNumber(t1Field.getValueRaw(), false);
    const pt2 = parsePositiveNumber(t2Field.getValueRaw(), false);
    const pw1 = parsePositiveNumber(w1Field.getValueRaw(), false);
    const pw2 = parsePositiveNumber(w2Field.getValueRaw(), false);

    t1Field.setError(pt1.status === 'error' ? pt1.message : null);
    t2Field.setError(pt2.status === 'error' ? pt2.message : null);
    w1Field.setError(pw1.status === 'error' ? pw1.message : null);
    w2Field.setError(pw2.status === 'error' ? pw2.message : null);

    const firstErr = [pt1, pt2, pw1, pw2].find((p) => p.status === 'error');
    if (firstErr && firstErr.status === 'error') {
      resultCard.showResult(errorResult(firstErr.message));
      return;
    }
    if ([pt1, pt2, pw1, pw2].some((p) => p.status === 'empty')) {
      resultCard.showPlaceholder();
      return;
    }
    if (
      pt1.status !== 'ok' ||
      pt2.status !== 'ok' ||
      pw1.status !== 'ok' ||
      pw2.status !== 'ok'
    ) {
      return;
    }

    resultCard.showResult(
      calcResolution({
        method,
        t1: pt1.value,
        t2: pt2.value,
        w1: pw1.value,
        w2: pw2.value,
        timeUnit: timeUnitCtrl.getUnit(),
      }),
    );
  }

  return el('div', { className: 'card' }, [
    el('div', { className: 'card-header' }, [
      el('div', {}, [
        el('h2', { className: 'card-title' }, ['2. 分离度 Rs']),
        el('p', { className: 'card-desc' }, ['自动判定：≥ 1.5 合格 / 1.0–1.5 部分分离 / < 1.0 不合格']),
      ]),
    ]),
    methodSwitch,
    el('div', { className: 'form-grid' }, [
      timeUnitCtrl.root,
      t1Field.root,
      t2Field.root,
      w1Field.root,
      w2Field.root,
    ]),
    el('div', { style: 'margin-top: 16px;' }, [resultCard.root]),
  ]);
}

function createTailingFactorCard(): HTMLElement {
  const resultCard = createResultCard('拖尾因子计算结果');

  const timeUnitCtrl = createTimeUnitSelect(() => {
    syncSuffixes();
    recompute();
  });

  const aField = createNumberField({
    label: '5% 峰高处前沿距峰顶距离 A',
    fixedSuffix: 'min',
    placeholder: '例如 0.10',
    onChange: () => recompute(),
  });
  const bField = createNumberField({
    label: '5% 峰高处峰顶距后沿距离 B',
    fixedSuffix: 'min',
    placeholder: '例如 0.15',
    onChange: () => recompute(),
  });

  function syncSuffixes(): void {
    const u = timeUnitCtrl.getUnit();
    for (const f of [aField, bField]) {
      const suf = f.root.querySelector('.field-suffix');
      if (suf) suf.textContent = u;
    }
  }

  function recompute(): void {
    const pA = parsePositiveNumber(aField.getValueRaw(), true);
    const pB = parsePositiveNumber(bField.getValueRaw(), false);

    aField.setError(pA.status === 'error' ? pA.message : null);
    bField.setError(pB.status === 'error' ? pB.message : null);

    if (pA.status === 'error') {
      resultCard.showResult(errorResult(pA.message));
      return;
    }
    if (pB.status === 'error') {
      resultCard.showResult(errorResult(pB.message));
      return;
    }
    if (pA.status === 'empty' || pB.status === 'empty') {
      resultCard.showPlaceholder();
      return;
    }

    resultCard.showResult(
      calcTailingFactor({
        a: pA.value,
        b: pB.value,
        timeUnit: timeUnitCtrl.getUnit(),
      }),
    );
  }

  return el('div', { className: 'card' }, [
    el('div', { className: 'card-header' }, [
      el('div', {}, [
        el('h2', { className: 'card-title' }, ['3. 拖尾因子 T（USP）']),
        el('p', { className: 'card-desc' }, [`T = (A + B) / (2A)；${TAILING_FACTOR_USP_HINT}`]),
      ]),
    ]),
    el('div', { className: 'form-grid' }, [
      timeUnitCtrl.root,
      aField.root,
      bField.root,
    ]),
    el('div', { style: 'margin-top: 16px;' }, [resultCard.root]),
  ]);
}

function createRetentionFactorCard(): HTMLElement {
  const resultCard = createResultCard('保留因子计算结果');

  const timeUnitCtrl = createTimeUnitSelect(() => {
    syncSuffixes();
    recompute();
  });

  const tRField = createNumberField({
    label: '保留时间 tR',
    fixedSuffix: 'min',
    placeholder: '例如 5.0',
    onChange: () => recompute(),
  });
  const t0Field = createNumberField({
    label: '死时间 t₀',
    fixedSuffix: 'min',
    placeholder: '例如 1.0',
    onChange: () => recompute(),
  });

  function syncSuffixes(): void {
    const u = timeUnitCtrl.getUnit();
    for (const f of [tRField, t0Field]) {
      const suf = f.root.querySelector('.field-suffix');
      if (suf) suf.textContent = u;
    }
  }

  function recompute(): void {
    const ptR = parsePositiveNumber(tRField.getValueRaw(), false);
    const pt0 = parsePositiveNumber(t0Field.getValueRaw(), true);

    tRField.setError(ptR.status === 'error' ? ptR.message : null);
    t0Field.setError(pt0.status === 'error' ? pt0.message : null);

    if (pt0.status === 'error') {
      resultCard.showResult(errorResult(pt0.message));
      return;
    }
    if (ptR.status === 'error') {
      resultCard.showResult(errorResult(ptR.message));
      return;
    }
    if (ptR.status === 'empty' || pt0.status === 'empty') {
      resultCard.showPlaceholder();
      return;
    }

    resultCard.showResult(
      calcRetentionFactor({
        tR: ptR.value,
        t0: pt0.value,
        timeUnit: timeUnitCtrl.getUnit(),
      }),
    );
  }

  return el('div', { className: 'card' }, [
    el('div', { className: 'card-header' }, [
      el('div', {}, [
        el('h2', { className: 'card-title' }, ['4. 保留因子 k']),
        el('p', { className: 'card-desc' }, ['k = (tR − t₀) / t₀（要求 tR > t₀）']),
      ]),
    ]),
    el('div', { className: 'form-grid' }, [
      timeUnitCtrl.root,
      tRField.root,
      t0Field.root,
    ]),
    el('div', { style: 'margin-top: 16px;' }, [resultCard.root]),
  ]);
}

export function createChromatographyPanel(): HTMLElement {
  return el('div', {}, [
    createPlateNumberCard(),
    createResolutionCard(),
    createTailingFactorCard(),
    createRetentionFactorCard(),
  ]);
}
