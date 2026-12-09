import { LandXmlModel, countModel, parseLandXml, segmentsToPoints } from './landxml';
import { Plan2D } from './plan2d';
import { Tin3D } from './tin3d';
import { renderTree } from './tree';
import { Selection } from './selection';

type Mode = '2d' | '3d';

const vscode = acquireVsCodeApi();

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function button(label: string, className: string): HTMLButtonElement {
  const node = el('button', className, label);
  node.type = 'button';
  return node;
}

function formatNumber(value: number): string {
  const abs = Math.abs(value);
  const digits = abs >= 1000 ? 0 : abs >= 100 ? 1 : 2;
  return value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

const app = document.getElementById('app');
if (!app) {
  throw new Error('Could not find the #app element in the webview.');
}
app.replaceChildren();

let mode: Mode = '2d';
let model: LandXmlModel | null = null;
let tinDirty = true;

/* ---------------------------------------------------------------- Layout */

const toolbar = el('div', 'toolbar');
const brand = el('div', 'brand');
const titleEl = el('div', 'file-title', 'LandXML Preview');
const subtitleEl = el('div', 'file-subtitle', 'Waiting for data…');
brand.append(titleEl, subtitleEl);

const actions = el('div', 'toolbar-actions');
const segmented = el('div', 'segmented');
const btn2d = button('2D', 'seg-btn');
const btn3d = button('3D', 'seg-btn');
segmented.append(btn2d, btn3d);

const wireBtn = button('Wireframe', 'tool-btn');
wireBtn.hidden = true;
const fitBtn = button('Fit', 'tool-btn');
const sidebarBtn = button('Hide tree', 'tool-btn');
actions.append(segmented, wireBtn, fitBtn, sidebarBtn);
toolbar.append(brand, actions);

const workspace = el('div', 'workspace');
const sidebar = el('aside', 'sidebar');
const stage = el('section', 'stage');

const statusbar = el('div', 'statusbar');
const statusLeft = el('div', 'status-left', '');
const statusRight = el('div', 'status-right', '');
statusbar.append(statusLeft, statusRight);

const plan = new Plan2D();
const tin = new Tin3D();
stage.append(plan.el, tin.el);

const errorBox = el('div', 'error-overlay');
errorBox.hidden = true;
stage.append(errorBox);

workspace.append(sidebar, stage);
app.append(toolbar, workspace, statusbar);

/* ------------------------------------------------------------- Behaviour */

plan.onStatus = (text) => {
  if (mode === '2d') {
    statusLeft.textContent = text;
  }
};
tin.onStatus = (text) => {
  if (mode === '3d') {
    statusLeft.textContent = text;
  }
};

function ensureTinModel(): void {
  if (tinDirty || !model) {
    tin.setModel(model);
    tinDirty = false;
  }
}

function setMode(next: Mode): void {
  mode = next;
  plan.el.hidden = next !== '2d';
  tin.el.hidden = next !== '3d';
  btn2d.classList.toggle('active', next === '2d');
  btn3d.classList.toggle('active', next === '3d');
  btn2d.setAttribute('aria-pressed', String(next === '2d'));
  btn3d.setAttribute('aria-pressed', String(next === '3d'));
  wireBtn.hidden = next !== '3d';

  if (next === '3d') {
    ensureTinModel();
    tin.refresh();
    tin.setActive(true);
    tin.fit();
  } else {
    tin.setActive(false);
    plan.refresh();
  }
}

function describeSelection(sel: Selection): string {
  if (!model) {
    return '';
  }
  switch (sel.kind) {
    case 'alignment': {
      const alignment = model.alignments[sel.index];
      if (!alignment) {
        return '';
      }
      const points = segmentsToPoints(alignment.segments);
      const length = alignment.length !== undefined ? `${formatNumber(alignment.length)} m` : `${formatNumber(points.length)} points`;
      return `Alignment: ${alignment.name} · ${length}`;
    }
    case 'surface': {
      const surface = model.surfaces[sel.index];
      return surface ? `Surface: ${surface.name} · ${surface.points.length} vertices` : '';
    }
    case 'parcel': {
      const parcel = model.parcels[sel.index];
      if (!parcel) {
        return '';
      }
      const area = parcel.area !== undefined ? ` · ${formatNumber(parcel.area)} m²` : '';
      return `Parcel: ${parcel.name}${area}`;
    }
    case 'planFeature': {
      const feature = model.planFeatures[sel.index];
      return feature ? `Plan feature: ${feature.name}` : '';
    }
    case 'point': {
      const point = model.points[sel.index];
      if (!point) {
        return '';
      }
      return `Point ${point.name || point.id}: E ${formatNumber(point.pos.e)} · N ${formatNumber(point.pos.n)} · Z ${formatNumber(point.pos.z)}`;
    }
  }
}

function onSelect(sel: Selection): void {
  if (sel.kind === 'surface') {
    setMode('3d');
    ensureTinModel();
    tin.fit();
  } else {
    if (mode !== '2d') {
      setMode('2d');
    }
    plan.setSelection(sel);
  }
  statusLeft.textContent = describeSelection(sel);
}

function showError(message: string): void {
  errorBox.replaceChildren();
  errorBox.append(el('div', 'error-title', 'Could not read LandXML'), el('pre', 'error-message', message));
  errorBox.hidden = false;
}

function hideError(): void {
  errorBox.hidden = true;
  errorBox.replaceChildren();
}

function updateSubtitle(current: LandXmlModel): void {
  const parts: string[] = [];
  if (current.header.version) {
    parts.push(`LandXML ${current.header.version}`);
  }
  if (current.alignments.length) {
    parts.push(`${current.alignments.length} alignment${current.alignments.length === 1 ? '' : 's'}`);
  }
  if (current.surfaces.length) {
    parts.push(`${current.surfaces.length} surface${current.surfaces.length === 1 ? '' : 's'}`);
  }
  if (current.parcels.length) {
    parts.push(`${current.parcels.length} parcel${current.parcels.length === 1 ? '' : 's'}`);
  }
  if (current.points.length) {
    parts.push(`${current.points.length} point${current.points.length === 1 ? '' : 's'}`);
  }
  subtitleEl.textContent = parts.join('  ·  ') || 'LandXML';
}

function load(text: string, fileName?: string): void {
  try {
    const parsed = parseLandXml(text, fileName ?? '');
    model = parsed;
    tinDirty = true;

    titleEl.textContent = parsed.fileName || 'LandXML';
    updateSubtitle(parsed);
    hideError();

    renderTree(sidebar, parsed, {
      onSelect,
      onRevealSource: () => vscode.postMessage({ type: 'reveal' }),
    });

    plan.setModel(parsed);
    if (mode === '3d') {
      ensureTinModel();
    }

    const stats = countModel(parsed);
    statusRight.textContent = `${stats.vertices.toLocaleString('en-US')} vertices · ${stats.triangles.toLocaleString('en-US')} triangles`;
    statusLeft.textContent = parsed.warnings[0] ?? 'Ready';
  } catch (error) {
    model = null;
    const message = error instanceof Error ? error.message : String(error);
    showError(message);
    titleEl.textContent = fileName || 'LandXML';
    subtitleEl.textContent = 'Parse error';
    statusRight.textContent = '';
    statusLeft.textContent = 'Could not parse the file';

    sidebar.replaceChildren();
    const errorHeader = el('div', 'tree-header');
    errorHeader.append(
      el('div', 'tree-file', fileName || 'LandXML'),
      el('div', 'file-subtitle', 'Could not parse'),
    );
    sidebar.append(errorHeader, el('div', 'tree-warning', message));

    plan.setModel(null);
    tin.setModel(null);
    tinDirty = false;
  }
}

/* -------------------------------------------------------------- Controls */

btn2d.addEventListener('click', () => setMode('2d'));
btn3d.addEventListener('click', () => setMode('3d'));

fitBtn.addEventListener('click', () => {
  if (mode === '2d') {
    plan.fitAll();
  } else {
    tin.fit();
  }
});

wireBtn.addEventListener('click', () => {
  const visible = tin.toggleWireframe();
  wireBtn.classList.toggle('active', visible);
});

sidebarBtn.addEventListener('click', () => {
  const hidden = app.classList.toggle('sidebar-hidden');
  sidebarBtn.textContent = hidden ? 'Show tree' : 'Hide tree';
  requestAnimationFrame(() => {
    plan.refresh();
    tin.refresh();
  });
});

window.addEventListener('keydown', (event) => {
  const target = event.target as HTMLElement | null;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
    return;
  }
  if (event.key === '1') {
    setMode('2d');
  } else if (event.key === '2') {
    setMode('3d');
  } else if (event.key === 'f' || event.key === 'F') {
    fitBtn.click();
  }
});

window.addEventListener('message', (event: MessageEvent) => {
  const data = event.data as { type?: string; text?: string; fileName?: string } | undefined;
  if (!data || data.type !== 'update' || typeof data.text !== 'string') {
    return;
  }
  load(data.text, data.fileName);
});

setMode('2d');
vscode.postMessage({ type: 'ready' });
