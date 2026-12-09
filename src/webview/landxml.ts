/**
 * Minimal LandXML parser that runs in the webview (using the browser DOMParser).
 * No external dependencies, namespace-agnostic (relies on localName).
 */

export interface Vec3 {
  e: number;
  n: number;
  z: number;
}

export type SegmentKind = 'Line' | 'Curve' | 'Spiral' | 'IrregularLine';

export interface Segment {
  kind: SegmentKind;
  start?: Vec3;
  end?: Vec3;
  center?: Vec3;
  radius?: number;
  length?: number;
  rot?: string;
}

export interface ProfilePoint {
  sta: number;
  z: number;
}

export interface Alignment {
  name: string;
  desc: string;
  length?: number;
  staStart?: number;
  segments: Segment[];
  profile: ProfilePoint[];
}

export interface Surface {
  name: string;
  points: Vec3[];
  faces: number[][];
  surfType: string;
}

export interface PolylineFeature {
  name: string;
  code: string;
  closed: boolean;
  area?: number;
  points: Vec3[];
}

export interface CgPoint {
  id: string;
  name: string;
  code: string;
  pos: Vec3;
}

export interface LandXmlModel {
  fileName: string;
  header: { version: string; date: string; time: string; language: string };
  project: { name: string; desc: string };
  application: { name: string; manufacturer: string; version: string };
  coordinateSystem: string;
  units: { linear: string; angular: string; area: string; volume: string };
  alignments: Alignment[];
  surfaces: Surface[];
  parcels: PolylineFeature[];
  planFeatures: PolylineFeature[];
  points: CgPoint[];
  warnings: string[];
}

export interface Bounds {
  minE: number;
  maxE: number;
  minN: number;
  maxN: number;
  minZ: number;
  maxZ: number;
}

function attr(el: Element, name: string): string {
  return el.getAttribute(name) ?? '';
}

function num(value: string | null | undefined): number | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  const n = Number(value.trim());
  return Number.isFinite(n) ? n : undefined;
}

function attrNum(el: Element, name: string): number | undefined {
  return num(el.getAttribute(name));
}

function kids(el: Element, name: string): Element[] {
  const out: Element[] = [];
  for (const child of Array.from(el.children)) {
    if (child.localName === name) {
      out.push(child);
    }
  }
  return out;
}

function firstKid(el: Element, name: string): Element | undefined {
  for (const child of Array.from(el.children)) {
    if (child.localName === name) {
      return child;
    }
  }
  return undefined;
}

function descendants(el: Element, name: string): Element[] {
  const out: Element[] = [];
  const walk = (node: Element) => {
    for (const child of Array.from(node.children)) {
      if (child.localName === name) {
        out.push(child);
      }
      walk(child);
    }
  };
  walk(el);
  return out;
}

function parseVec(el: Element | undefined | null): Vec3 | undefined {
  if (!el) {
    return undefined;
  }
  const parts = (el.textContent ?? '')
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
  if (parts.length < 2) {
    return undefined;
  }
  // LandXML stores coordinates as Northing, Easting, [Elevation] — north first, not E-N.
  const n = Number(parts[0]);
  const e = Number(parts[1]);
  if (!Number.isFinite(e) || !Number.isFinite(n)) {
    return undefined;
  }
  const z = parts.length > 2 ? Number(parts[2]) : 0;
  return { e, n, z: Number.isFinite(z) ? z : 0 };
}

function parseSegment(el: Element): Segment | undefined {
  const kind = el.localName as SegmentKind;
  if (kind !== 'Line' && kind !== 'Curve' && kind !== 'Spiral' && kind !== 'IrregularLine') {
    return undefined;
  }
  return {
    kind,
    start: parseVec(firstKid(el, 'Start')),
    end: parseVec(firstKid(el, 'End')),
    center: parseVec(firstKid(el, 'Center')),
    radius: attrNum(el, 'radius'),
    length: attrNum(el, 'length'),
    rot: el.getAttribute('rot') ?? undefined,
  };
}

function parseCoordGeom(parent: Element): Segment[] {
  const geom = firstKid(parent, 'CoordGeom');
  if (!geom) {
    return [];
  }
  const out: Segment[] = [];
  for (const child of Array.from(geom.children)) {
    const segment = parseSegment(child);
    if (segment) {
      out.push(segment);
    }
  }
  return out;
}

/** Sample a circular arc into a point chain. */
function sampleArc(segment: Segment, steps = 32): Vec3[] {
  const { start, end, center } = segment;
  if (!start || !end || !center) {
    return [];
  }
  const a0 = Math.atan2(start.n - center.n, start.e - center.e);
  const a1 = Math.atan2(end.n - center.n, end.e - center.e);
  const rot = (segment.rot ?? '').toLowerCase();
  let sweep = a1 - a0;

  if (rot === 'ccw') {
    while (sweep <= 0) {
      sweep += Math.PI * 2;
    }
  } else if (rot === 'cw') {
    while (sweep >= 0) {
      sweep -= Math.PI * 2;
    }
  } else if (sweep > Math.PI) {
    sweep -= Math.PI * 2;
  } else if (sweep < -Math.PI) {
    sweep += Math.PI * 2;
  }

  const radius = Math.hypot(start.e - center.e, start.n - center.n);
  const out: Vec3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = a0 + (sweep * i) / steps;
    out.push({
      e: center.e + radius * Math.cos(t),
      n: center.n + radius * Math.sin(t),
      z: start.z + (end.z - start.z) * (i / steps),
    });
  }
  return out;
}

/** Convert a list of geometry segments into a polyline for drawing. */
export function segmentsToPoints(segments: Segment[]): Vec3[] {
  const out: Vec3[] = [];
  const push = (v: Vec3) => {
    const last = out[out.length - 1];
    if (last && Math.abs(last.e - v.e) < 1e-9 && Math.abs(last.n - v.n) < 1e-9) {
      return;
    }
    out.push(v);
  };

  for (const segment of segments) {
    if (segment.kind === 'Curve' && segment.start && segment.end && segment.center) {
      for (const point of sampleArc(segment)) {
        push(point);
      }
    } else {
      if (segment.start) {
        push(segment.start);
      }
      if (segment.end) {
        push(segment.end);
      }
    }
  }
  return out;
}

function parseAlignments(root: Element): Alignment[] {
  const out: Alignment[] = [];
  for (const group of kids(root, 'Alignments')) {
    for (const el of kids(group, 'Alignment')) {
      const profile: ProfilePoint[] = [];
      const profAlign = descendants(el, 'ProfAlign')[0];
      if (profAlign) {
        for (const pvi of descendants(profAlign, 'PVI')) {
          const v = parseVec(pvi);
          if (v) {
            profile.push({ sta: v.e, z: v.n });
          }
        }
      }
      out.push({
        name: attr(el, 'name') || '(unnamed)',
        desc: attr(el, 'desc'),
        length: attrNum(el, 'length'),
        staStart: attrNum(el, 'staStart'),
        segments: parseCoordGeom(el),
        profile,
      });
    }
  }
  return out;
}

function parseSurfaces(root: Element): Surface[] {
  const out: Surface[] = [];
  for (const group of kids(root, 'Surfaces')) {
    for (const el of kids(group, 'Surface')) {
      const definition = firstKid(el, 'Definition') ?? el;
      const pnts = firstKid(definition, 'Pnts');
      const facesEl = firstKid(definition, 'Faces');

      const points: Vec3[] = [];
      const indexById = new Map<string, number>();
      if (pnts) {
        for (const p of kids(pnts, 'P')) {
          const v = parseVec(p);
          if (!v) {
            continue;
          }
          indexById.set(p.getAttribute('id') ?? String(points.length), points.length);
          points.push(v);
        }
      }

      const faces: number[][] = [];
      if (facesEl) {
        for (const f of kids(facesEl, 'F')) {
          const ids = (f.textContent ?? '').trim().split(/[\s,]+/).filter(Boolean);
          if (ids.length < 3) {
            continue;
          }
          const tri: number[] = [];
          for (const id of ids.slice(0, 3)) {
            const index = indexById.get(id);
            if (index === undefined) {
              tri.length = 0;
              break;
            }
            tri.push(index);
          }
          if (tri.length === 3) {
            faces.push(tri);
          }
        }
      }

      out.push({
        name: attr(el, 'name') || '(unnamed)',
        points,
        faces,
        surfType: attr(definition, 'surfType') || 'TIN',
      });
    }
  }
  return out;
}

function parsePolylineFeatures(root: Element, groupName: string, itemName: string, closed: boolean): PolylineFeature[] {
  const out: PolylineFeature[] = [];
  for (const group of kids(root, groupName)) {
    for (const el of kids(group, itemName)) {
      out.push({
        name: attr(el, 'name') || '(unnamed)',
        code: attr(el, 'code'),
        closed,
        area: attrNum(el, 'area'),
        points: segmentsToPoints(parseCoordGeom(el)),
      });
    }
  }
  return out;
}

function parseCgPoints(root: Element): CgPoint[] {
  const out: CgPoint[] = [];
  for (const group of kids(root, 'CgPoints')) {
    for (const el of kids(group, 'CgPoint')) {
      const pos = parseVec(el);
      if (!pos) {
        continue;
      }
      out.push({
        id: attr(el, 'id'),
        name: attr(el, 'name'),
        code: attr(el, 'code'),
        pos,
      });
    }
  }
  return out;
}

function parseUnits(root: Element): LandXmlModel['units'] {
  const units = firstKid(root, 'Units');
  const result = { linear: '', angular: '', area: '', volume: '' };
  if (!units) {
    return result;
  }
  const el = firstKid(units, 'Metric') ?? firstKid(units, 'Imperial') ?? units;
  result.linear = attr(el, 'linearUnit');
  result.angular = attr(el, 'angularUnit');
  result.area = attr(el, 'areaUnit');
  result.volume = attr(el, 'volumeUnit');
  return result;
}

function findParserError(doc: Document): Element | undefined {
  for (const el of Array.from(doc.getElementsByTagName('*'))) {
    if (el.localName === 'parsererror') {
      return el;
    }
  }
  return undefined;
}

function parserErrorMessage(el: Element): string {
  let raw = '';
  for (const child of Array.from(el.children)) {
    if (child.localName === 'div' && child.textContent?.trim()) {
      raw = child.textContent.trim();
      break;
    }
  }
  if (!raw) {
    raw = (el.textContent ?? '')
      .replace(/This page contains the following errors:\s*/i, '')
      .replace(/Below is a rendering of the page up to the first error\.?/i, '')
      .trim();
  }
  if (!raw) {
    return 'Invalid XML.';
  }
  const match = /line (\d+) at column (\d+):\s*(.*)/i.exec(raw);
  if (match) {
    return `Line ${match[1]}, column ${match[2]}: ${match[3]}`;
  }
  return raw;
}

export function parseLandXml(text: string, fileName = ''): LandXmlModel {
  const doc = new DOMParser().parseFromString(text, 'application/xml');

  const parseError = findParserError(doc);
  if (parseError) {
    throw new Error(parserErrorMessage(parseError));
  }

  const root = doc.documentElement;
  if (!root) {
    throw new Error('The file is empty or has no root element.');
  }

  const warnings: string[] = [];
  if (root.localName !== 'LandXML') {
    warnings.push(`The root element is <${root.localName}>, not <LandXML>.`);
  }

  const project = firstKid(root, 'Project');
  const application = firstKid(root, 'Application');
  const coordinateSystem = firstKid(root, 'CoordinateSystem');

  const model: LandXmlModel = {
    fileName,
    header: {
      version: attr(root, 'version'),
      date: attr(root, 'date'),
      time: attr(root, 'time'),
      language: attr(root, 'language'),
    },
    project: {
      name: project ? attr(project, 'name') : '',
      desc: project ? attr(project, 'desc') : '',
    },
    application: {
      name: application ? attr(application, 'name') : '',
      manufacturer: application ? attr(application, 'manufacturer') : '',
      version: application ? attr(application, 'version') : '',
    },
    coordinateSystem: coordinateSystem ? attr(coordinateSystem, 'name') : '',
    units: parseUnits(root),
    alignments: parseAlignments(root),
    surfaces: parseSurfaces(root),
    parcels: parsePolylineFeatures(root, 'Parcels', 'Parcel', true),
    planFeatures: parsePolylineFeatures(root, 'PlanFeatures', 'PlanFeature', false),
    points: parseCgPoints(root),
    warnings,
  };

  if (model.header.version && !/^1\./.test(model.header.version)) {
    warnings.push(`LandXML version ${model.header.version} has not been tested.`);
  }

  return model;
}

/** Collect every point used to compute the viewport. */
export function collectPoints(model: LandXmlModel): Vec3[] {
  const out: Vec3[] = [];
  for (const alignment of model.alignments) {
    out.push(...segmentsToPoints(alignment.segments));
  }
  for (const parcel of model.parcels) {
    out.push(...parcel.points);
  }
  for (const feature of model.planFeatures) {
    out.push(...feature.points);
  }
  for (const point of model.points) {
    out.push(point.pos);
  }
  for (const surface of model.surfaces) {
    out.push(...surface.points);
  }
  return out;
}

export function boundsOf(points: Vec3[]): Bounds | undefined {
  if (points.length === 0) {
    return undefined;
  }
  let minE = Infinity;
  let maxE = -Infinity;
  let minN = Infinity;
  let maxN = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const p of points) {
    if (!Number.isFinite(p.e) || !Number.isFinite(p.n)) {
      continue;
    }
    minE = Math.min(minE, p.e);
    maxE = Math.max(maxE, p.e);
    minN = Math.min(minN, p.n);
    maxN = Math.max(maxN, p.n);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  }

  if (!Number.isFinite(minE) || !Number.isFinite(minN)) {
    return undefined;
  }
  if (!Number.isFinite(minZ)) {
    minZ = 0;
    maxZ = 0;
  }
  return { minE, maxE, minN, maxN, minZ, maxZ };
}

export function countModel(model: LandXmlModel): { vertices: number; triangles: number } {
  let vertices = 0;
  let triangles = 0;
  for (const surface of model.surfaces) {
    vertices += surface.points.length;
    triangles += surface.faces.length;
  }
  return { vertices, triangles };
}
