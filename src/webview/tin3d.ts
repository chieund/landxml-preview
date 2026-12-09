import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LandXmlModel, Surface, countModel } from './landxml';

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

const RAMP: Array<[number, number, number]> = [
  [0.16, 0.35, 0.75],
  [0.13, 0.66, 0.78],
  [0.36, 0.78, 0.36],
  [0.94, 0.79, 0.25],
  [0.84, 0.30, 0.22],
];

function ramp(t: number): [number, number, number] {
  const clamped = clamp01(t) * (RAMP.length - 1);
  const i = Math.min(Math.floor(clamped), RAMP.length - 2);
  const f = clamped - i;
  const a = RAMP[i];
  const b = RAMP[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

export class Tin3D {
  public readonly el: HTMLDivElement;
  public onStatus?: (text: string) => void;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly content = new THREE.Group();
  private readonly empty: HTMLDivElement;
  private readonly resizeObserver: ResizeObserver;

  private readonly hemi: THREE.HemisphereLight;
  private readonly sun: THREE.DirectionalLight;
  private readonly grid = new THREE.GridHelper(1, 10);

  private surfaces: Surface[] = [];
  private wireOverlays: THREE.LineSegments[] = [];

  private size = 100;
  private minZ = 0;
  private maxZ = 0;
  private centerE = 0;
  private centerN = 0;
  private centerZ = 0;

  private frame = 0;
  private active = false;
  private hovered = false;

  public constructor() {
    this.el = document.createElement('div');
    this.el.className = 'view view-3d';

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.el.appendChild(this.renderer.domElement);

    this.empty = document.createElement('div');
    this.empty.className = 'view-empty';
    this.empty.textContent = 'No TIN surfaces in this file.';
    this.empty.hidden = true;
    this.el.appendChild(this.empty);

    this.scene = new THREE.Scene();
    this.scene.add(this.content);

    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 1e6);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.addEventListener('change', () => {
      if (this.hovered) {
        this.updateStatus();
      }
    });

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x334455, 1.4);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.0);
    this.scene.add(this.hemi, this.sun);

    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.25;
    this.scene.add(this.grid);

    this.renderer.domElement.addEventListener('pointerenter', () => {
      this.hovered = true;
    });
    this.renderer.domElement.addEventListener('pointerleave', () => {
      this.hovered = false;
    });

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.el);
    this.resize();
  }

  public setModel(model: LandXmlModel | null): void {
    this.clearContent();
    this.surfaces = model?.surfaces.filter((s) => s.points.length > 0 && s.faces.length > 0) ?? [];

    if (this.surfaces.length === 0 || !model) {
      this.empty.hidden = false;
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.empty.hidden = true;

    this.computeExtent(this.surfaces);
    this.buildMeshes(this.surfaces, model);
    this.buildReferencePlane();
    this.fit();

    const stats = countModel(model);
    this.updateStatus(stats);
    this.requestRender();
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (active) {
      this.requestRender();
    } else if (this.frame) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
  }

  public fit(): void {
    const distance = this.size * 1.5;
    this.controls.target.set(0, 0, 0);
    this.camera.position.set(distance * 0.7, distance * 0.75, distance * 0.7);
    this.camera.near = Math.max(this.size / 5000, 0.05);
    this.camera.far = this.size * 50;
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.requestRender();
  }

  public refresh(): void {
    this.resize();
    this.requestRender();
  }

  public toggleWireframe(): boolean {
    const visible = this.wireOverlays.length === 0 ? false : !this.wireOverlays[0].visible;
    for (const line of this.wireOverlays) {
      line.visible = visible;
    }
    this.requestRender();
    return visible;
  }

  private computeExtent(surfaces: Surface[]): void {
    let minE = Infinity;
    let maxE = -Infinity;
    let minN = Infinity;
    let maxN = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (const surface of surfaces) {
      for (const p of surface.points) {
        minE = Math.min(minE, p.e);
        maxE = Math.max(maxE, p.e);
        minN = Math.min(minN, p.n);
        maxN = Math.max(maxN, p.n);
        minZ = Math.min(minZ, p.z);
        maxZ = Math.max(maxZ, p.z);
      }
    }

    this.minZ = Number.isFinite(minZ) ? minZ : 0;
    this.maxZ = Number.isFinite(maxZ) ? maxZ : 0;
    this.centerE = (minE + maxE) / 2;
    this.centerN = (minN + maxN) / 2;
    this.centerZ = (this.minZ + this.maxZ) / 2;

    const spanE = maxE - minE;
    const spanN = maxN - minN;
    const spanZ = this.maxZ - this.minZ;
    this.size = Math.max(spanE, spanN, spanZ, 10);
  }

  private buildMeshes(surfaces: Surface[], model: LandXmlModel): void {
    const zRange = Math.max(this.maxZ - this.minZ, 1e-9);
    const wireBudget = 250_000;
    const totalFaces = model.surfaces.reduce((sum, s) => sum + s.faces.length, 0);

    for (const surface of surfaces) {
      const count = surface.points.length;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);

      for (let i = 0; i < count; i++) {
        const p = surface.points[i];
        positions[i * 3] = p.e - this.centerE;
        positions[i * 3 + 1] = p.z - this.centerZ;
        positions[i * 3 + 2] = -(p.n - this.centerN);

        const [r, g, b] = ramp((p.z - this.minZ) / zRange);
        colors[i * 3] = r;
        colors[i * 3 + 1] = g;
        colors[i * 3 + 2] = b;
      }

      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geometry.setIndex(surface.faces.flat());
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();

      const material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        side: THREE.DoubleSide,
        metalness: 0.05,
        roughness: 0.85,
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = surface.name;
      this.content.add(mesh);

      if (totalFaces <= wireBudget) {
        const wireGeometry = new THREE.WireframeGeometry(geometry);
        const wireMaterial = new THREE.LineBasicMaterial({
          color: 0x000000,
          transparent: true,
          opacity: 0.18,
        });
        const wire = new THREE.LineSegments(wireGeometry, wireMaterial);
        wire.visible = false;
        this.wireOverlays.push(wire);
        this.content.add(wire);
      }
    }

    this.sun.position.set(this.size * 0.6, this.size * 1.4, this.size * 0.5);
    this.hemi.position.set(0, this.size, 0);
  }

  private buildReferencePlane(): void {
    const span = this.size * 1.4;
    this.grid.scale.set(span, 1, span);
    this.grid.position.set(0, this.minZ - this.centerZ, 0);
  }

  private updateStatus(stats?: { vertices: number; triangles: number }): void {
    const parts: string[] = [`${this.surfaces.length} surface${this.surfaces.length === 1 ? '' : 's'}`];
    if (stats) {
      parts.push(`${stats.vertices.toLocaleString('en-US')} vertices`);
      parts.push(`${stats.triangles.toLocaleString('en-US')} triangles`);
    }
    parts.push(`elevation ${this.minZ.toFixed(1)}–${this.maxZ.toFixed(1)} m`);
    this.onStatus?.(parts.join('  ·  '));
  }

  private resize(): void {
    const rect = this.el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) {
      return;
    }
    this.renderer.setSize(rect.width, rect.height);
    this.camera.aspect = rect.width / rect.height;
    this.camera.updateProjectionMatrix();
    this.requestRender();
  }

  private requestRender(): void {
    if (!this.active) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    if (this.frame) {
      return;
    }
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (): void => {
    this.frame = 0;
    if (!this.active) {
      return;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.tick);
  };

  private clearContent(): void {
    this.wireOverlays = [];
    for (const child of [...this.content.children]) {
      this.content.remove(child);
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose();
      const material = mesh.material;
      if (Array.isArray(material)) {
        material.forEach((m) => m.dispose());
      } else if (material) {
        (material as THREE.Material).dispose();
      }
    }
  }

  public dispose(): void {
    this.setActive(false);
    this.resizeObserver.disconnect();
    this.clearContent();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
