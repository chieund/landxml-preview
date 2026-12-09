import { Bounds, LandXmlModel, Vec3, boundsOf, segmentsToPoints } from './landxml';
import { Selection } from './selection';

interface Palette {
  bg: string;
  grid: string;
  gridStrong: string;
  text: string;
  muted: string;
  alignment: string;
  parcelFill: string;
  parcelStroke: string;
  planFeature: string;
  point: string;
  surface: string;
}

function palette(): Palette {
  const dark =
    document.body.classList.contains('vscode-dark') ||
    document.body.classList.contains('vscode-high-contrast');
  return dark
    ? {
        bg: '#1e1e1e',
        grid: '#2a2a2a',
        gridStrong: '#383838',
        text: '#cccccc',
        muted: '#8a8a8a',
        alignment: '#4fc3f7',
        parcelFill: 'rgba(129, 199, 132, 0.12)',
        parcelStroke: '#81c784',
        planFeature: '#ffb74d',
        point: '#ef5350',
        surface: '#9575cd',
      }
    : {
        bg: '#ffffff',
        grid: '#eeeeee',
        gridStrong: '#e0e0e0',
        text: '#333333',
        muted: '#777777',
        alignment: '#0277bd',
        parcelFill: 'rgba(46, 125, 50, 0.10)',
        parcelStroke: '#2e7d32',
        planFeature: '#ef6c00',
        point: '#c62828',
        surface: '#5e35b1',
      };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function formatNumber(value: number): string {
  const abs = Math.abs(value);
  const digits = abs >= 1000 ? 0 : abs >= 100 ? 1 : 2;
  return value.toLocaleString('vi-VN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export class Plan2D {
  public readonly el: HTMLDivElement;
  public onStatus?: (text: string) => void;

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly palette = palette();
  private readonly resizeObserver: ResizeObserver;

  private model: LandXmlModel | null = null;
  private selection: Selection | null = null;

  private scale = 1;
  private tx = 0;
  private ty = 0;
  private width = 1;
  private height = 1;
  private dpr = 1;

  private dragging = false;
  private dragX = 0;
  private dragY = 0;
  private hover: Vec3 | null = null;
  private pendingFrame = 0;

  public constructor() {
    this.el = document.createElement('div');
    this.el.className = 'view view-2d';

    this.canvas = document.createElement('canvas');
    this.el.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize the 2D canvas.');
    }
    this.ctx = ctx;

    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerUp);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.addEventListener('dblclick', this.handleDoubleClick);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.el);
    this.resize();
  }

  public setModel(model: LandXmlModel | null): void {
    this.model = model;
    this.selection = null;
    this.fitAll();
  }

  public setSelection(selection: Selection | null): void {
    this.selection = selection;
    if (selection) {
      this.fitSelection();
    } else {
      this.fitAll();
    }
  }

  public fitAll(): void {
    if (!this.model) {
      this.draw();
      return;
    }
    this.fitPoints(this.collectAllPoints());
  }

  public refresh(): void {
    this.resize();
  }

  private collectAllPoints(): Vec3[] {
    const model = this.model;
    if (!model) {
      return [];
    }
    const points: Vec3[] = [];
    for (const alignment of model.alignments) {
      points.push(...segmentsToPoints(alignment.segments));
    }
    for (const parcel of model.parcels) {
      points.push(...parcel.points);
    }
    for (const feature of model.planFeatures) {
      points.push(...feature.points);
    }
    for (const point of model.points) {
      points.push(point.pos);
    }
    if (points.length === 0) {
      for (const surface of model.surfaces) {
        points.push(...surface.points);
      }
    }
    return points;
  }

  private pointsFor(selection: Selection): Vec3[] {
    const model = this.model;
    if (!model) {
      return [];
    }
    switch (selection.kind) {
      case 'alignment': {
        const alignment = model.alignments[selection.index];
        return alignment ? segmentsToPoints(alignment.segments) : [];
      }
      case 'parcel':
        return model.parcels[selection.index]?.points ?? [];
      case 'planFeature':
        return model.planFeatures[selection.index]?.points ?? [];
      case 'surface':
        return model.surfaces[selection.index]?.points ?? [];
      case 'point': {
        const point = model.points[selection.index];
        return point ? [point.pos] : [];
      }
    }
  }

  private fitSelection(): void {
    if (!this.selection) {
      return;
    }
    this.fitPoints(this.pointsFor(this.selection));
  }

  private fitPoints(points: Vec3[]): void {
    const bounds = boundsOf(points);
    if (!bounds) {
      this.draw();
      return;
    }
    const bounds2d: Bounds = bounds;
    let { minE, maxE, minN, maxN } = bounds2d;
    if (maxE - minE < 1e-9) {
      minE -= 10;
      maxE += 10;
    }
    if (maxN - minN < 1e-9) {
      minN -= 10;
      maxN += 10;
    }

    const pad = 56;
    const usableW = Math.max(this.width - pad * 2, 40);
    const usableH = Math.max(this.height - pad * 2, 40);
    const scale = Math.min(usableW / (maxE - minE), usableH / (maxN - minN));
    this.scale = clamp(scale, 1e-7, 1e7);

    const cx = (minE + maxE) / 2;
    const cy = (minN + maxN) / 2;
    this.tx = this.width / 2 - cx * this.scale;
    this.ty = this.height / 2 + cy * this.scale;
    this.draw();
  }

  private resize(): void {
    const rect = this.el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) {
      return;
    }
    this.width = rect.width;
    this.height = rect.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    this.canvas.style.width = `${rect.width}px`;
    this.canvas.style.height = `${rect.height}px`;
    this.draw();
  }

  private worldToScreen(e: number, n: number): { x: number; y: number } {
    return { x: e * this.scale + this.tx, y: -n * this.scale + this.ty };
  }

  private screenToWorld(x: number, y: number): { e: number; n: number } {
    return { e: (x - this.tx) / this.scale, n: -(y - this.ty) / this.scale };
  }

  private scheduleDraw(): void {
    if (this.pendingFrame) {
      return;
    }
    this.pendingFrame = requestAnimationFrame(() => {
      this.pendingFrame = 0;
      this.draw();
    });
  }

  private draw(): void {
    const { ctx } = this;
    const w = this.width;
    const h = this.height;
    if (w < 1 || h < 1) {
      return;
    }

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = this.palette.bg;
    ctx.fillRect(0, 0, w, h);

    this.drawGrid(w, h);

    const model = this.model;
    if (model) {
      this.drawParcels(model);
      this.drawPlanFeatures(model);
      this.drawAlignments(model);
      this.drawPoints(model);
    }

    this.drawScaleBar();
    this.drawNorthArrow(w);

    if (this.hover) {
      const { x, y } = this.worldToScreen(this.hover.e, this.hover.n);
      ctx.save();
      ctx.strokeStyle = this.palette.muted;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      ctx.restore();
    }
  }

  private niceStep(targetWorld: number): number {
    if (!Number.isFinite(targetWorld) || targetWorld <= 0) {
      return 1;
    }
    const power = Math.pow(10, Math.floor(Math.log10(targetWorld)));
    const norm = targetWorld / power;
    let multiplier = 1;
    if (norm >= 5) {
      multiplier = 5;
    } else if (norm >= 2) {
      multiplier = 2;
    }
    return multiplier * power;
  }

  private drawGrid(w: number, h: number): void {
    const { ctx } = this;
    const step = this.niceStep(90 / this.scale);
    if (!Number.isFinite(step) || step <= 0) {
      return;
    }

    const topLeft = this.screenToWorld(0, 0);
    const bottomRight = this.screenToWorld(w, h);
    const eStart = Math.ceil(topLeft.e / step) * step;
    const eEnd = bottomRight.e;
    const nStart = Math.ceil(bottomRight.n / step) * step;
    const nEnd = topLeft.n;

    ctx.save();
    ctx.lineWidth = 1;
    ctx.font = '11px sans-serif';

    for (let e = eStart; e <= eEnd + step * 0.5; e += step) {
      const x = this.worldToScreen(e, 0).x;
      ctx.strokeStyle = Math.abs(e) < step * 0.5 ? this.palette.gridStrong : this.palette.grid;
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, 0);
      ctx.lineTo(Math.round(x) + 0.5, h);
      ctx.stroke();
    }
    for (let n = nStart; n <= nEnd + step * 0.5; n += step) {
      const y = this.worldToScreen(0, n).y;
      ctx.strokeStyle = Math.abs(n) < step * 0.5 ? this.palette.gridStrong : this.palette.grid;
      ctx.beginPath();
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(w, Math.round(y) + 0.5);
      ctx.stroke();
    }

    ctx.fillStyle = this.palette.muted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    if (this.scale * step > 48) {
      const labelEvery = Math.ceil(60 / (this.scale * step));
      let index = 0;
      for (let e = eStart; e <= eEnd; e += step, index++) {
        if (index % labelEvery !== 0) {
          continue;
        }
        const x = this.worldToScreen(e, 0).x;
        ctx.fillText(formatNumber(e), x + 3, h - 16);
      }
      index = 0;
      for (let n = nStart; n <= nEnd; n += step, index++) {
        if (index % labelEvery !== 0) {
          continue;
        }
        const y = this.worldToScreen(0, n).y;
        ctx.fillText(formatNumber(n), 4, y + 2);
      }
    }
    ctx.restore();
  }

  private strokePolyline(
    points: Vec3[],
    color: string,
    lineWidth: number,
    closed: boolean,
  ): void {
    if (points.length < 2) {
      return;
    }
    const { ctx } = this;
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      const { x, y } = this.worldToScreen(points[i].e, points[i].n);
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    if (closed) {
      ctx.closePath();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  private drawParcels(model: LandXmlModel): void {
    const { ctx } = this;
    for (let i = 0; i < model.parcels.length; i++) {
      const parcel = model.parcels[i];
      const selected = this.selection?.kind === 'parcel' && this.selection.index === i;
      if (parcel.points.length >= 3) {
        ctx.beginPath();
        for (let k = 0; k < parcel.points.length; k++) {
          const { x, y } = this.worldToScreen(parcel.points[k].e, parcel.points[k].n);
          if (k === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.closePath();
        ctx.fillStyle = this.palette.parcelFill;
        ctx.fill();
      }
      this.strokePolyline(
        parcel.points,
        selected ? '#ffffff' : this.palette.parcelStroke,
        selected ? 2.5 : 1.5,
        true,
      );
      this.drawLabel(this.centroid(parcel.points), parcel.name, this.palette.parcelStroke);
    }
  }

  private drawPlanFeatures(model: LandXmlModel): void {
    for (let i = 0; i < model.planFeatures.length; i++) {
      const feature = model.planFeatures[i];
      const selected = this.selection?.kind === 'planFeature' && this.selection.index === i;
      this.strokePolyline(
        feature.points,
        selected ? '#ffffff' : this.palette.planFeature,
        selected ? 2.5 : 1.5,
        false,
      );
    }
  }

  private drawAlignments(model: LandXmlModel): void {
    for (let i = 0; i < model.alignments.length; i++) {
      const alignment = model.alignments[i];
      const points = segmentsToPoints(alignment.segments);
      const selected = this.selection?.kind === 'alignment' && this.selection.index === i;

      this.strokePolyline(points, selected ? '#ffffff' : this.palette.alignment, selected ? 3 : 2, false);

      if (points.length > 0) {
        const start = this.worldToScreen(points[0].e, points[0].n);
        const ctx = this.ctx;
        ctx.fillStyle = this.palette.alignment;
        ctx.beginPath();
        ctx.arc(start.x, start.y, 4, 0, Math.PI * 2);
        ctx.fill();
        this.drawLabel(points[0], alignment.name, this.palette.alignment);
      }
    }
  }

  private drawPoints(model: LandXmlModel): void {
    const { ctx } = this;
    for (let i = 0; i < model.points.length; i++) {
      const point = model.points[i];
      const { x, y } = this.worldToScreen(point.pos.e, point.pos.n);
      if (x < -10 || y < -10 || x > this.width + 10 || y > this.height + 10) {
        continue;
      }
      const selected = this.selection?.kind === 'point' && this.selection.index === i;
      ctx.beginPath();
      ctx.arc(x, y, selected ? 5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = selected ? '#ffffff' : this.palette.point;
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = this.palette.point;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  private centroid(points: Vec3[]): Vec3 | undefined {
    if (points.length === 0) {
      return undefined;
    }
    let e = 0;
    let n = 0;
    for (const p of points) {
      e += p.e;
      n += p.n;
    }
    return { e: e / points.length, n: n / points.length, z: 0 };
  }

  private drawLabel(point: Vec3 | undefined, text: string, color: string): void {
    if (!point || !text) {
      return;
    }
    const { ctx } = this;
    const { x, y } = this.worldToScreen(point.e, point.n);
    ctx.save();
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    const metrics = ctx.measureText(text);
    ctx.fillStyle = this.palette.bg;
    ctx.globalAlpha = 0.75;
    ctx.fillRect(x + 5, y - 16, metrics.width + 6, 16);
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.fillText(text, x + 8, y - 3);
    ctx.restore();
  }

  private drawScaleBar(): void {
    const { ctx } = this;
    const targetPx = 120;
    const worldLength = this.niceStep(targetPx / this.scale);
    const px = worldLength * this.scale;
    const x = 16;
    const y = this.height - 58;

    ctx.save();
    ctx.strokeStyle = this.palette.text;
    ctx.fillStyle = this.palette.text;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + px, y);
    ctx.moveTo(x, y - 5);
    ctx.lineTo(x, y + 5);
    ctx.moveTo(x + px, y - 5);
    ctx.lineTo(x + px, y + 5);
    ctx.stroke();
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const label = worldLength.toLocaleString('vi-VN', { maximumFractionDigits: 1 });
    ctx.fillText(`${label} m`, x + px / 2, y + 6);
    ctx.restore();
  }

  private drawNorthArrow(w: number): void {
    const { ctx } = this;
    const x = w - 28;
    const y = 28;
    ctx.save();
    ctx.strokeStyle = this.palette.muted;
    ctx.fillStyle = this.palette.text;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    ctx.lineTo(x - 6, y + 6);
    ctx.lineTo(x, y + 1);
    ctx.lineTo(x + 6, y + 6);
    ctx.closePath();
    ctx.stroke();
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('N', x, y + 18);
    ctx.restore();
  }

  private handleWheel = (event: WheelEvent): void => {
    event.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;
    const world = this.screenToWorld(mx, my);
    const factor = Math.exp(-event.deltaY * 0.0015);
    const nextScale = clamp(this.scale * factor, 1e-7, 1e7);
    this.scale = nextScale;
    this.tx = mx - world.e * nextScale;
    this.ty = my + world.n * nextScale;
    this.scheduleDraw();
  };

  private handlePointerDown = (event: PointerEvent): void => {
    this.dragging = true;
    this.dragX = event.clientX;
    this.dragY = event.clientY;
    this.canvas.setPointerCapture(event.pointerId);
    this.canvas.style.cursor = 'grabbing';
  };

  private handlePointerMove = (event: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;

    if (this.dragging) {
      this.tx += event.clientX - this.dragX;
      this.ty += event.clientY - this.dragY;
      this.dragX = event.clientX;
      this.dragY = event.clientY;
    }

    const world = this.screenToWorld(mx, my);
    this.hover = { e: world.e, n: world.n, z: 0 };
    this.onStatus?.(
      `E ${formatNumber(world.e)}  ·  N ${formatNumber(world.n)}  ·  1:${formatNumber(1 / this.scale)}`,
    );
    this.scheduleDraw();
  };

  private handlePointerUp = (event: PointerEvent): void => {
    this.dragging = false;
    if (this.canvas.hasPointerCapture(event.pointerId)) {
      this.canvas.releasePointerCapture(event.pointerId);
    }
    this.canvas.style.cursor = 'grab';
  };

  private handlePointerLeave = (): void => {
    this.hover = null;
    this.scheduleDraw();
  };

  private handleDoubleClick = (): void => {
    this.selection = null;
    this.fitAll();
  };

  public dispose(): void {
    this.resizeObserver.disconnect();
    if (this.pendingFrame) {
      cancelAnimationFrame(this.pendingFrame);
    }
  }
}
