import { LandXmlModel } from './landxml';
import { Selection } from './selection';

export interface TreeCallbacks {
  onSelect: (selection: Selection) => void;
  onRevealSource: () => void;
}

function formatNumber(value: number): string {
  const abs = Math.abs(value);
  const digits = abs >= 1000 ? 0 : 1;
  return value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function element<K extends keyof HTMLElementTagNameMap>(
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

function infoRow(label: string, value: string): HTMLElement {
  const row = element('div', 'info-row');
  row.append(element('span', 'info-label', label), element('span', 'info-value', value || '—'));
  return row;
}

function itemRow(label: string, meta: string, color: string, onActivate: () => void): HTMLElement {
  const button = element('button', 'tree-item');
  button.type = 'button';

  const dot = element('span', 'tree-dot');
  dot.style.background = color;
  const text = element('span', 'tree-text', label);
  button.append(dot, text);
  if (meta) {
    button.append(element('span', 'tree-meta', meta));
  }
  button.addEventListener('click', onActivate);
  return button;
}

function section(
  title: string,
  count: number | null,
  open: boolean,
  color: string,
): { root: HTMLDetailsElement; body: HTMLDivElement } {
  const root = element('details', 'tree-section');
  root.open = open;

  const summary = element('summary', 'tree-summary');
  const dot = element('span', 'tree-dot');
  dot.style.background = color;
  summary.append(dot, element('span', 'tree-title', title));
  if (count !== null) {
    summary.append(element('span', 'tree-count', String(count)));
  }
  root.append(summary);

  const body = element('div', 'tree-body');
  root.append(body);
  return { root, body };
}

const MAX_ITEMS_PER_SECTION = 400;

export function renderTree(host: HTMLElement, model: LandXmlModel, callbacks: TreeCallbacks): void {
  host.replaceChildren();

  const header = element('div', 'tree-header');
  header.append(element('div', 'tree-file', model.fileName || 'LandXML'));
  const reveal = element('button', 'link-button', 'Open XML source');
  reveal.type = 'button';
  reveal.addEventListener('click', callbacks.onRevealSource);
  header.append(reveal);
  host.append(header);

  if (model.warnings.length > 0) {
    const warn = element('div', 'tree-warning');
    warn.textContent = model.warnings.join(' · ');
    host.append(warn);
  }

  const info = section('File info', null, true, '#7e8a97');
  info.body.append(
    infoRow('Version', model.header.version),
    infoRow('Date', [model.header.date, model.header.time].filter(Boolean).join(' ')),
    infoRow('Project', model.project.name),
    infoRow('Application', model.application.name),
    infoRow('Coordinate system', model.coordinateSystem),
    infoRow('Linear unit', model.units.linear),
    infoRow('Angular unit', model.units.angular),
  );
  host.append(info.root);

  const alignments = section('Alignments', model.alignments.length, true, '#4fc3f7');
  model.alignments.slice(0, MAX_ITEMS_PER_SECTION).forEach((alignment, index) => {
    const meta = alignment.length !== undefined ? `${formatNumber(alignment.length)} m` : `${alignment.segments.length} segments`;
    alignments.body.append(
      itemRow(alignment.name, meta, '#4fc3f7', () => callbacks.onSelect({ kind: 'alignment', index })),
    );
  });
  host.append(alignments.root);

  const surfaces = section('Surfaces', model.surfaces.length, model.surfaces.length <= 5, '#9575cd');
  model.surfaces.slice(0, MAX_ITEMS_PER_SECTION).forEach((surface, index) => {
    const meta = `${surface.points.length} vertices · ${surface.faces.length} triangles`;
    surfaces.body.append(
      itemRow(surface.name, meta, '#9575cd', () => callbacks.onSelect({ kind: 'surface', index })),
    );
  });
  host.append(surfaces.root);

  const parcels = section('Parcels', model.parcels.length, true, '#81c784');
  model.parcels.slice(0, MAX_ITEMS_PER_SECTION).forEach((parcel, index) => {
    const meta = parcel.area !== undefined ? `${formatNumber(parcel.area)} m²` : '';
    parcels.body.append(
      itemRow(parcel.name, meta, '#81c784', () => callbacks.onSelect({ kind: 'parcel', index })),
    );
  });
  host.append(parcels.root);

  const features = section('Plan features', model.planFeatures.length, model.planFeatures.length > 0, '#ffb74d');
  model.planFeatures.slice(0, MAX_ITEMS_PER_SECTION).forEach((feature, index) => {
    features.body.append(
      itemRow(feature.name, feature.code, '#ffb74d', () =>
        callbacks.onSelect({ kind: 'planFeature', index }),
      ),
    );
  });
  host.append(features.root);

  const points = section('Points (CgPoint)', model.points.length, false, '#ef5350');
  model.points.slice(0, MAX_ITEMS_PER_SECTION).forEach((point, index) => {
    const meta = `E ${formatNumber(point.pos.e)} · N ${formatNumber(point.pos.n)}`;
    points.body.append(
      itemRow(point.name || point.id || `#${index + 1}`, meta, '#ef5350', () =>
        callbacks.onSelect({ kind: 'point', index }),
      ),
    );
  });
  host.append(points.root);

  for (const detail of [alignments, surfaces, parcels, features, points]) {
    const total = detail.body.children.length;
    const sectionCount = Number(detail.root.querySelector('.tree-count')?.textContent ?? '0');
    if (sectionCount > total) {
      detail.body.append(
        element('div', 'tree-more', `… and ${sectionCount - total} more (hidden to keep things fast)`),
      );
    }
  }
}
