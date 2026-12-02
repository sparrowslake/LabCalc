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
  svgPath: string;
  createPanel: () => HTMLElement;
}

const TABS: readonly TabSpec[] = [
  {
    id: 'solution',
    label: '溶液配制',
    svgPath:
      '<path d="M9 3h6M10 3v5.4L5.2 17a2.5 2.5 0 0 0 2.2 3.7h9.2a2.5 2.5 0 0 0 2.2-3.7L14 8.4V3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.3 15h9.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    createPanel: createSolutionPanel,
  },
  {
    id: 'dilution',
    label: '稀释与标准曲线',
    svgPath:
      '<path d="M7 3v14a2 2 0 0 0 4 0V3M6 3h6M15 7v10a2 2 0 0 0 4 0V7M14 7h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 11h4M15 13h4" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    createPanel: createDilutionPanel,
  },
  {
    id: 'buffer',
    label: '缓冲液',
    svgPath:
      '<path d="M12 3.5c3.5 4.2 6 7.3 6 10.5a6 6 0 0 1-12 0c0-3.2 2.5-6.3 6-10.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.5 14.5h5M12 12v5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    createPanel: createBufferPanel,
  },
  {
    id: 'conversion',
    label: '单位换算',
    svgPath:
      '<path d="M4 8h13l-3-3M20 16H7l3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    createPanel: createConversionPanel,
  },
  {
    id: 'chromatography',
    label: '色谱参数',
    svgPath:
      '<path d="M3 19h18M4 19c2 0 2.5-8 4-8s2 8 3.8 8c1.8 0 2.3-14 4.2-14s2.4 14 4.5 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    createPanel: createChromatographyPanel,
  },
];

function createSvgIcon(innerMarkup: string, className: string): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', className);
  svg.innerHTML = innerMarkup;
  return svg;
}

function mountApp(): void {
  const root = document.getElementById('app');
  if (!root) return;

  const brandIcon = createSvgIcon(TABS[0]!.svgPath, 'app-brand-icon');
  const header = el('header', { className: 'app-header' }, [
    el('div', { className: 'app-header-inner' }, [
      el('h1', { className: 'app-brand' }, [brandIcon, 'LabCalc 实验室计算器']),
      el('p', { className: 'app-subtitle' }, [
        '离线、可审计、展示推导步骤的化学与药学实验室常用计算器',
      ]),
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
      [createSvgIcon(tab.svgPath, 'tab-icon'), el('span', {}, [tab.label])],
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
