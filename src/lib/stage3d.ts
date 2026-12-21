import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MaterialName, StagePart, StudioLayer } from '../types/studio';

const DEFAULT_ASSEMBLY_PARTS: StagePart[] = [
  { shape: 'disc', r: 1.0, z: -0.38, height: 0.22, material: 'black', offset: [0, 0, -0.89] },
  { shape: 'disc', r: 0.88, z: -0.21, height: 0.09, material: 'copper', offset: [0, 0, -0.49] },
  { shape: 'disc', r: 0.99, z: -0.09, height: 0.12, material: 'metal', offset: [0, 0, -0.21] },
  { shape: 'disc', r: 0.84, z: 0.05, height: 0.13, material: 'black', offset: [0, 0, 0.12] },
  { shape: 'disc', r: 0.82, z: 0.155, height: 0.05, material: 'copper', offset: [0, 0, 0.36] },
  { shape: 'disc', r: 0.88, z: 0.27, height: 0.15, material: 'metal', offset: [0, 0, 0.63] },
  { shape: 'disc', r: 0.72, z: 0.38, height: 0.07, material: 'black', offset: [0, 0, 0.89] },
  { shape: 'disc', r: 0.48, z: 0.46, height: 0.085, material: 'copper', offset: [0, 0, 1.08] },
  { shape: 'ring', r: 0.18, z: 0.54, material: 'metal', offset: [0, 0, 1.32] },
  { shape: 'ring', r: 0.28, z: 0.54, material: 'metal', offset: [0, 0, 1.48] },
  { shape: 'ring', r: 0.4, z: 0.54, material: 'glass', offset: [0, 0, 1.65] },
];

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface AssemblyItem {
  mesh: THREE.Mesh;
  base: THREE.Vector3;
  offset: THREE.Vector3;
}

export class StudioStage3D {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private group: THREE.Group;
  private items: AssemblyItem[] = [];
  private currentKey = '';
  private width = 0;
  private height = 0;
  private isSoftwareGl = false;

  public get canvas(): HTMLCanvasElement | null {
    return this.renderer ? this.renderer.domElement : null;
  }

  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    this.group = new THREE.Group();
    this.scene.add(this.group);

    if (typeof document !== 'undefined') {
      this.isSoftwareGl = detectSoftwareGl();
      try {
        this.renderer = new THREE.WebGLRenderer({
          antialias: !this.isSoftwareGl,
          alpha: true,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: true,
        });
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.15;
        this.renderer.setClearColor(0x000000, 0);

        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.scene.environment = pmrem.fromScene(
          new RoomEnvironment(),
          0.04
        ).texture;
        pmrem.dispose();
      } catch {
        this.renderer = null;
      }
    }

    // Studio 3-point lighting with warm/cool contrast matching blender_stage.py
    const hemi = new THREE.HemisphereLight(0xbcdfff, 0x162230, 0.9);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffebd1, 2.8);
    key.position.set(-3.2, 5.2, 4.2);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x3ad8ff, 3.4);
    rim.position.set(4.5, 2.2, -1.8);
    this.scene.add(rim);

    const back = new THREE.DirectionalLight(0x7c8dff, 2.2);
    back.position.set(-2.5, 1.4, -3.5);
    this.scene.add(back);
  }

  private createMaterial(name: MaterialName): THREE.Material {
    switch (name) {
      case 'black':
        return new THREE.MeshPhysicalMaterial({
          color: 0x0b1218,
          metalness: 0.78,
          roughness: 0.24,
          clearcoat: 0.35,
        });
      case 'copper':
        return new THREE.MeshPhysicalMaterial({
          color: 0xd46a2c,
          metalness: 0.92,
          roughness: 0.2,
          anisotropy: 0.4,
        });
      case 'glass':
        return new THREE.MeshPhysicalMaterial({
          color: 0xa6f0ff,
          metalness: 0.05,
          roughness: 0.06,
          transmission: this.isSoftwareGl ? 0 : 0.88,
          transparent: true,
          opacity: this.isSoftwareGl ? 0.45 : 0.92,
          ior: 1.52,
          clearcoat: 1.0,
        });
      case 'plastic':
        return new THREE.MeshStandardMaterial({
          color: 0x17707d,
          metalness: 0.0,
          roughness: 0.35,
        });
      case 'wood':
        return new THREE.MeshStandardMaterial({
          color: 0x6f3218,
          metalness: 0.0,
          roughness: 0.62,
        });
      case 'cloth':
        return new THREE.MeshPhysicalMaterial({
          color: 0x263954,
          metalness: 0.0,
          roughness: 0.88,
          sheen: 0.6,
        });
      case 'metal':
      default:
        return new THREE.MeshPhysicalMaterial({
          color: 0x7b93aa,
          metalness: 0.96,
          roughness: 0.22,
          anisotropy: 0.55,
        });
    }
  }

  private clearParts(): void {
    for (const item of this.items) {
      item.mesh.geometry.dispose();
      const mat = item.mesh.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat.dispose();
      this.group.remove(item.mesh);
    }
    this.items = [];
  }

  private ensureParts(parts: StagePart[]): void {
    const key = JSON.stringify(parts);
    if (key === this.currentKey) return;
    this.currentKey = key;
    this.clearParts();

    for (const part of parts) {
      const r = part.r ?? 0.9;
      let geom: THREE.BufferGeometry;
      if (part.shape === 'ring') {
        geom = new THREE.TorusGeometry(r, 0.028, 20, 64);
        geom.rotateX(Math.PI / 2);
      } else if (part.shape === 'ball') {
        geom = new THREE.SphereGeometry(r, 36, 24);
      } else if (part.shape === 'box') {
        geom = new THREE.BoxGeometry(r, r, r);
      } else {
        // disc with beveled edges simulated via LatheGeometry
        const h = part.height ?? 0.16;
        const b = Math.min(0.024, h * 0.25, r * 0.08);
        const pts = [
          new THREE.Vector2(0, -h / 2),
          new THREE.Vector2(r - b, -h / 2),
          new THREE.Vector2(r, -h / 2 + b),
          new THREE.Vector2(r, h / 2 - b),
          new THREE.Vector2(r - b, h / 2),
          new THREE.Vector2(0, h / 2),
        ];
        geom = new THREE.LatheGeometry(pts, 64);
      }

      const mat = this.createMaterial(part.material || 'metal');
      const mesh = new THREE.Mesh(geom, mat);
      const [bx, by, bz] = part.xyz ?? [0, 0, part.z ?? 0];
      // Map Blender Z-up coordinates cleanly to Three.js Y-up
      const base = new THREE.Vector3(bx, bz, -by);
      const [ox, oy, oz] = part.offset ?? [0, 0, 0];
      const offset = new THREE.Vector3(ox, oz, -oy);
      mesh.position.copy(base);
      this.group.add(mesh);
      this.items.push({ mesh, base, offset });
    }
  }

  public renderLayer(
    layer: StudioLayer,
    uNorm: number,
    width: number,
    height: number
  ): HTMLCanvasElement | null {
    if (!this.renderer) return null;
    const renderW = Math.min(720, Math.max(240, Math.round(width)));
    const renderH = Math.min(720, Math.max(240, Math.round(height)));

    if (renderW !== this.width || renderH !== this.height) {
      this.width = renderW;
      this.height = renderH;
      this.renderer.setSize(renderW, renderH, false);
      this.camera.aspect = renderW / renderH;
    }

    const parts =
      layer.parts && layer.parts.length > 0
        ? layer.parts
        : DEFAULT_ASSEMBLY_PARTS;
    this.ensureParts(parts);

    const u = Math.max(0, Math.min(1, uNorm));
    const azimuth = ((layer.azimuth ?? -25) + (layer.orbit ?? 140) * u) * (Math.PI / 180);
    const dist = (layer.distance ?? 6.2) + (layer.dolly ?? 0) * u;
    const elev = layer.elevation ?? 2.8;
    const lens = (layer.lens ?? 46) + (layer.zoom ?? 0) * u;
    const fov = 2 * Math.atan(24 / (2 * Math.max(18, lens))) * (180 / Math.PI);

    this.camera.fov = Math.max(18, Math.min(75, fov));
    this.camera.updateProjectionMatrix();
    this.camera.position.set(
      Math.sin(azimuth) * dist,
      elev,
      Math.cos(azimuth) * dist
    );
    this.camera.lookAt((layer.pan ?? 0) * u, (layer.tilt ?? 0) * u, 0);

    const explodeAmt = (layer.explode ?? 0.9) * Math.pow(Math.sin(Math.PI * u), 2);
    const spinRad = ((layer.spin ?? 40) * u * Math.PI) / 180;

    for (const item of this.items) {
      item.mesh.position.copy(item.base).addScaledVector(item.offset, explodeAmt);
      item.mesh.rotation.y = spinRad;
    }

    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement;
  }

  public dispose(): void {
    this.clearParts();
    if (this.scene.environment) {
      this.scene.environment.dispose();
    }
    this.renderer?.dispose();
    this.renderer = null;
  }
}
