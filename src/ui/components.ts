import {
  calcHydrateMolarMass,
  COMPOUNDS,
  findCompoundById,
  formatHydrateSuffix,
  WATER_MOLAR_MASS,
} from '../core/compounds.ts';
import { type CalcResult, type Unit } from '../core/units.ts';

let uidCounter = 0;
export function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${uidCounter}`;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs?: Record<string, string>,
  children?: (Node | string)[],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'className') {
        node.className = v;
      } else {
        node.setAttribute(k, v);
      }
    }
  }
  if (children) {
    for (const child of children) {
      if (typeof child === 'string') {
        node.appendChild(document.createTextNode(child));
      } else {
        node.appendChild(child);
      }
    }
  }
  return node;
}

export interface NumberFieldHandle {
  root: HTMLElement;
  input: HTMLInputElement;
  unitSelect?: HTMLSelectElement;
  getValueRaw(): string;
  setValueRaw(val: string): void;
  getUnit(): Unit;
  setUnit(unit: Unit): void;
  setError(msg: string | null): void;
  setDisabled(disabled: boolean): void;
}

export interface NumberFieldOptions {
  label: string;
  placeholder?: string;
  defaultValue?: string;
  units?: readonly Unit[];
  defaultUnit?: Unit;
  fixedSuffix?: string;
  hint?: string;
  onChange: () => void;
}

/**
 * 通用数字输入行：<label for> 关联 + type="text" inputmode="decimal" + 单位后缀或下拉 + 字段级错误展示
 */
export function createNumberField(opts: NumberFieldOptions): NumberFieldHandle {
  const inputId = nextId('num-input');
  const errorId = `${inputId}-err`;

  const labelEl = el('label', { className: 'field-label', for: inputId }, [opts.label]);
  const inputEl = el('input', {
    id: inputId,
    className: 'field-input',
    type: 'text',
    inputmode: 'decimal',
    autocomplete: 'off',
    spellcheck: 'false',
    placeholder: opts.placeholder ?? '例如 10 或 1e-3',
    'aria-describedby': errorId,
  });
  if (opts.defaultValue !== undefined) {
    inputEl.value = opts.defaultValue;
  }

  const controlWrap = el('div', { className: 'field-control' }, [inputEl]);

  let unitSelect: HTMLSelectElement | undefined;
  if (opts.units && opts.units.length > 0) {
    unitSelect = el('select', {
      className: 'field-unit-select',
      'aria-label': `${opts.label}单位`,
    });
    for (const u of opts.units) {
      const opt = el('option', { value: u }, [u]);
      if (u === opts.defaultUnit) {
        opt.selected = true;
      }
      unitSelect.appendChild(opt);
    }
    unitSelect.addEventListener('change', opts.onChange);
    controlWrap.appendChild(unitSelect);
  } else if (opts.fixedSuffix) {
    controlWrap.appendChild(el('span', { className: 'field-suffix' }, [opts.fixedSuffix]));
  }

  inputEl.addEventListener('input', opts.onChange);

  const errorEl = el('div', {
    id: errorId,
    className: 'field-error',
    role: 'alert',
  });

  const children: HTMLElement[] = [labelEl, controlWrap];
  if (opts.hint) {
    children.push(el('div', { className: 'field-hint' }, [opts.hint]));
  }
  children.push(errorEl);

  const root = el('div', { className: 'field-group' }, children);

  return {
    root,
    input: inputEl,
    unitSelect,
    getValueRaw: () => inputEl.value,
    setValueRaw: (val: string) => {
      inputEl.value = val;
    },
    getUnit: () => (unitSelect ? (unitSelect.value as Unit) : (opts.defaultUnit ?? 'g')),
    setUnit: (u: Unit) => {
      if (unitSelect) unitSelect.value = u;
    },
    setError: (msg: string | null) => {
      errorEl.textContent = msg ?? '';
      controlWrap.classList.toggle('has-error', Boolean(msg));
      if (msg) {
        inputEl.setAttribute('aria-invalid', 'true');
      } else {
        inputEl.removeAttribute('aria-invalid');
      }
    },
    setDisabled: (disabled: boolean) => {
      inputEl.disabled = disabled;
      if (unitSelect) unitSelect.disabled = disabled;
    },
  };
}

export interface CompoundPickerHandle {
  root: HTMLElement;
  molarMassField: NumberFieldHandle;
  onPresetLiquidSelected?: (preset: { purityPercent: number; densityGPerMl: number }) => void;
}

/**
 * 化合物与结晶水选择器：选择化合物后自动计算 M_hydrate = M_anhydrous + n × 18.015 并填入摩尔质量框
 */
export function createCompoundMolarMassPicker(opts: {
  molarMassLabel?: string;
  requiredHint?: string;
  onChange: () => void;
  onLiquidPreset?: (preset: { purityPercent: number; densityGPerMl: number }) => void;
}): CompoundPickerHandle {
  const compoundSelectId = nextId('compound-sel');
  const hydrateSelectId = nextId('hydrate-sel');

  const compoundSelect = el('select', {
    id: compoundSelectId,
    className: 'field-select-standalone',
  });
  compoundSelect.appendChild(el('option', { value: '' }, ['手动输入摩尔质量…']));
  for (const c of COMPOUNDS) {
    compoundSelect.appendChild(
      el('option', { value: c.id }, [`${c.name} (${c.formula}) — 无水 ${c.anhydrousM}`]),
    );
  }

  const hydrateSelect = el('select', {
    id: hydrateSelectId,
    className: 'field-select-standalone',
  });
  const populateHydrateOptions = (common?: readonly number[]): void => {
    const prev = hydrateSelect.value || '0';
    hydrateSelect.replaceChildren();
    for (let n = 0; n <= 12; n++) {
      const baseLabel = n === 0 ? '0 (无水)' : `${n} (${formatHydrateSuffix(n)})`;
      const isCommon = common ? common.includes(n) : false;
      const label = isCommon && n > 0 ? `${baseLabel} · 常见` : baseLabel;
      hydrateSelect.appendChild(el('option', { value: String(n) }, [label]));
    }
    hydrateSelect.value = prev;
  };
  populateHydrateOptions();
  hydrateSelect.disabled = true;

  const hydrateInfo = el('div', { className: 'field-hint' }, [
    `水合物按 M = M_无水 + n × ${WATER_MOLAR_MASS} 计算`,
  ]);

  const molarMassField = createNumberField({
    label: opts.molarMassLabel ?? '摩尔质量 M',
    fixedSuffix: 'g/mol',
    placeholder: opts.requiredHint ?? '例如 58.44',
    onChange: () => {
      // 用户手动改动摩尔质量时切回「手动输入」
      if (compoundSelect.value !== '') {
        compoundSelect.value = '';
        populateHydrateOptions();
        hydrateSelect.disabled = true;
        hydrateInfo.textContent = `水合物按 M = M_无水 + n × ${WATER_MOLAR_MASS} 计算`;
      }
      opts.onChange();
    },
  });

  const syncFromSelection = (): void => {
    const comp = findCompoundById(compoundSelect.value);
    if (!comp) {
      populateHydrateOptions();
      hydrateSelect.disabled = true;
      hydrateInfo.textContent = `水合物按 M = M_无水 + n × ${WATER_MOLAR_MASS} 计算`;
      opts.onChange();
      return;
    }
    populateHydrateOptions(comp.commonHydrates);
    hydrateSelect.disabled = false;
    const n = Number(hydrateSelect.value);
    const effectiveM = calcHydrateMolarMass(comp.anhydrousM, n);
    molarMassField.setValueRaw(String(effectiveM));
    molarMassField.setError(null);
    if (n > 0) {
      hydrateInfo.textContent = `当前使用 ${comp.formula}${formatHydrateSuffix(n)} 摩尔质量：${comp.anhydrousM} + ${n} × ${WATER_MOLAR_MASS} = ${effectiveM} g/mol`;
    } else {
      hydrateInfo.textContent = `当前使用 ${comp.formula}（无水）摩尔质量：${comp.anhydrousM} g/mol`;
    }
    if (comp.liquidPreset && opts.onLiquidPreset) {
      opts.onLiquidPreset(comp.liquidPreset);
    }
    opts.onChange();
  };

  compoundSelect.addEventListener('change', () => {
    const comp = findCompoundById(compoundSelect.value);
    if (comp) {
      hydrateSelect.value = '0';
    }
    syncFromSelection();
  });

  hydrateSelect.addEventListener('change', syncFromSelection);

  const compoundGroup = el('div', { className: 'field-group' }, [
    el('label', { className: 'field-label', for: compoundSelectId }, ['常用化合物快速选择']),
    compoundSelect,
  ]);

  const hydrateGroup = el('div', { className: 'field-group' }, [
    el('label', { className: 'field-label', for: hydrateSelectId }, ['结晶水数目 n (0–12)']),
    hydrateSelect,
    hydrateInfo,
  ]);

  const wrapper = el('div', { className: 'form-grid full-width' }, [
    compoundGroup,
    hydrateGroup,
    molarMassField.root,
  ]);

  return {
    root: wrapper,
    molarMassField,
  };
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 降级到隐藏 textarea 复制
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function createCopyButton(label: string, getText: () => string, primary = false): HTMLButtonElement {
  const btn = el(
    'button',
    {
      type: 'button',
      className: primary ? 'btn btn-primary' : 'btn',
    },
    [label],
  );
  let timer: ReturnType<typeof setTimeout> | null = null;
  btn.addEventListener('click', () => {
    const content = getText();
    if (!content) return;
    void copyToClipboard(content).then((ok) => {
      if (timer) clearTimeout(timer);
      btn.textContent = ok ? '已复制' : '复制失败';
      timer = setTimeout(() => {
        btn.textContent = label;
      }, 1600);
    });
  });
  return btn;
}

export interface ResultCardHandle {
  root: HTMLElement;
  showPlaceholder(message?: string): void;
  showResult(result: CalcResult, extraNode?: HTMLElement, extraButtons?: HTMLButtonElement[]): void;
}

/**
 * 通用结果卡片：aria-live="polite"，支持空输入占位、红色错误、主结果大字、步骤推导、黄色警告条、一键复制实验记录
 */
export function createResultCard(
  title = '计算结果',
  options?: { embedded?: boolean },
): ResultCardHandle {
  const bodyEl = el('div', {
    'aria-live': 'polite',
    'aria-atomic': 'true',
  });

  const embedded = options?.embedded ?? false;
  const root = embedded
    ? el('div', { className: 'result-embedded' }, [
        el('div', { className: 'result-embedded-title' }, [title]),
        bodyEl,
      ])
    : el('div', { className: 'card' }, [
        el('div', { className: 'card-header' }, [el('h3', { className: 'card-title' }, [title])]),
        bodyEl,
      ]);

  const showPlaceholder = (message = '输入参数后显示结果'): void => {
    bodyEl.replaceChildren(el('div', { className: 'result-placeholder' }, [message]));
  };

  const showResult = (
    result: CalcResult,
    extraNode?: HTMLElement,
    extraButtons?: HTMLButtonElement[],
  ): void => {
    bodyEl.replaceChildren();

    if (result.error) {
      bodyEl.appendChild(el('div', { className: 'error-banner', role: 'alert' }, [result.error]));
      return;
    }

    if (result.primary.length === 0 && !extraNode) {
      showPlaceholder();
      return;
    }

    if (result.primary.length > 0) {
      const grid = el('div', { className: 'primary-grid' });
      for (const item of result.primary) {
        const valueRow = el('div', { className: 'primary-value-row' }, [
          el('span', { className: 'primary-value' }, [item.value]),
        ]);
        if (item.unit) {
          valueRow.appendChild(el('span', { className: 'primary-unit' }, [item.unit]));
        }
        const cardChildren: HTMLElement[] = [
          el('div', { className: 'primary-label' }, [item.label]),
          valueRow,
        ];
        if (item.note) {
          cardChildren.push(el('div', { className: 'primary-note' }, [item.note]));
        }
        grid.appendChild(el('div', { className: 'primary-item' }, cardChildren));
      }
      bodyEl.appendChild(grid);
    }

    if (extraNode) {
      bodyEl.appendChild(extraNode);
    }

    if (result.warnings.length > 0) {
      const warnWrap = el('div', { className: 'warning-list' });
      for (const w of result.warnings) {
        warnWrap.appendChild(el('div', { className: 'warning-banner' }, [w]));
      }
      bodyEl.appendChild(warnWrap);
    }

    if (result.steps.length > 0) {
      const ul = el('ol', { className: 'steps-list' });
      for (const s of result.steps) {
        ul.appendChild(el('li', {}, [s.text]));
      }
      bodyEl.appendChild(
        el('div', { className: 'steps-box' }, [
          el('h4', { className: 'steps-title' }, ['推导步骤']),
          ul,
        ]),
      );
    }

    const actions = el('div', { className: 'action-row' });
    if (result.copyText) {
      const copyText = result.copyText;
      actions.appendChild(createCopyButton('复制实验记录文本', () => copyText, true));
    }
    if (extraButtons) {
      for (const b of extraButtons) {
        actions.appendChild(b);
      }
    }
    if (actions.childNodes.length > 0) {
      bodyEl.appendChild(actions);
    }
  };

  showPlaceholder();
  return { root, showPlaceholder, showResult };
}

/**
 * 单选模式切换条组件
 */
export function createModeSwitch<T extends string>(
  groupName: string,
  options: readonly { value: T; label: string }[],
  defaultValue: T,
  onSelect: (val: T) => void,
): HTMLElement {
  const wrap = el('div', { className: 'mode-switch', role: 'radiogroup' });
  for (const opt of options) {
    const id = nextId(groupName);
    const radio = el('input', {
      type: 'radio',
      id,
      name: groupName,
      value: opt.value,
    });
    if (opt.value === defaultValue) {
      radio.checked = true;
    }
    radio.addEventListener('change', () => {
      if (radio.checked) onSelect(opt.value);
    });
    const label = el('label', { for: id }, [opt.label]);
    wrap.appendChild(el('div', { className: 'mode-option' }, [radio, label]));
  }
  return wrap;
}

/**
 * 5.5 稀释比例约定说明框（固定在界面明示）
 */
export function createDilutionConventionBox(): HTMLElement {
  return el('div', { className: 'convention-box' }, [
    el('p', {}, ['稀释比例约定：「稀释 n 倍」= 1 份母液 + (n − 1) 份稀释液（终体积 n 份）；「比例 1:m」= 1 份母液 + m 份稀释液（稀释倍数 = m + 1）。']),
  ]);
}
