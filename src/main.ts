import './styles.css';
import { registerSW } from 'virtual:pwa-register';
import { el } from './ui/components.ts';
import { createBufferPanel } from './ui/panels/buffer.ts';
import { createChromatographyPanel } from './ui/panels/chromatography.ts';
import { createConversionPanel } from './ui/panels/conversion.ts';
import { createDilutionPanel } from './ui/panels/dilution.ts';
import { createSolutionPanel } from './ui/panels/solution.ts';

registerSW({ immediate: true });

interface TabSpec {
  id: 'solution' | 'dilution' | 'buffer' | 'conversion' | 'chromatography';
  label: string;
  createPanel: () => HTMLElement;
}

const TABS: readonly TabSpec[] = [
  { id: 'solution', label: '溶液配制', createPanel: createSolutionPanel },
  { id: 'dilution', label: '稀释与标准曲线', createPanel: createDilutionPanel },
  { id: 'buffer', label: '缓冲液', createPanel: createBufferPanel },
  { id: 'conversion', label: '单位换算', createPanel: createConversionPanel },
  { id: 'chromatography', label: '色谱参数', createPanel: createChromatographyPanel },
];

function mountApp(): void {
  const root = document.getElementById('app');
  if (!root) return;

  const header = el('header', { className: 'app-header' }, [
    el('div', { className: 'app-header-inner' }, [
      el('h1', { className: 'app-brand' }, ['LabCalc 实验室计算器']),
      el('p', { className: 'app-subtitle' }, ['化学与药学实验室常用计算']),
    ]),
  ]);

  const tabNav = el('nav', {
    className: 'tab-nav',
    role: 'tablist',
    'aria-label': '计算器功能面板',
  });

  const mainEl = el('main', { className: 'app-main' });

  const tabButtons: HTMLButtonElement[] = [];
  const panelElements: HTMLElement[] = [];

  function activateTab(index: number, focusTab = false): void {
    tabButtons.forEach((btn, i) => {
      const selected = i === index;
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      btn.tabIndex = selected ? 0 : -1;
      const panel = panelElements[i];
      if (panel) {
        panel.hidden = !selected;
      }
    });
    if (focusTab) {
      tabButtons[index]?.focus();
    }
  }

  TABS.forEach((tab, idx) => {
    const tabId = `tab-${tab.id}`;
    const panelId = `panel-${tab.id}`;

    const btn = el(
      'button',
      {
        id: tabId,
        type: 'button',
        className: 'tab-btn',
        role: 'tab',
        'aria-selected': idx === 0 ? 'true' : 'false',
        'aria-controls': panelId,
      },
      [tab.label],
    );
    btn.tabIndex = idx === 0 ? 0 : -1;
    btn.addEventListener('click', () => activateTab(idx, false));
    btn.addEventListener('keydown', (ev: KeyboardEvent) => {
      let nextIdx: number | null = null;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') {
        nextIdx = (idx + 1) % TABS.length;
      } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') {
        nextIdx = (idx - 1 + TABS.length) % TABS.length;
      } else if (ev.key === 'Home') {
        nextIdx = 0;
      } else if (ev.key === 'End') {
        nextIdx = TABS.length - 1;
      }
      if (nextIdx !== null) {
        ev.preventDefault();
        activateTab(nextIdx, true);
      }
    });

    const panelSection = el(
      'section',
      {
        id: panelId,
        className: 'panel-section',
        role: 'tabpanel',
        'aria-labelledby': tabId,
      },
      [tab.createPanel()],
    );
    panelSection.hidden = idx !== 0;

    tabButtons.push(btn);
    panelElements.push(panelSection);
    tabNav.appendChild(btn);
    mainEl.appendChild(panelSection);
  });

  const shell = el('div', { className: 'app-shell' }, [tabNav, mainEl]);

  const footer = el('footer', { className: 'app-footer' }, [
    '本工具仅辅助计算，实验参数请以试剂证书、药典与实验室 SOP 为准。',
  ]);

  root.replaceChildren(header, shell, footer);
}

mountApp();
