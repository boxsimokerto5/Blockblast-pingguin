import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BOARD_SIZE,
  BLOCK_PALETTE,
  type BlockColorId,
  type BoardGrid,
  type ClearEvent,
  type GamePhase,
  type GridCoord,
  type HammerPreview,
  type HoverPreview,
  type LightingMood,
} from './types';
import {
  createBlockEmblemTexture,
  createContactShadowTexture,
  createIceBlockBumpTexture,
  createSkyGradientTexture,
  createSnowTextures,
  createSnowflakeSpriteTexture,
  createWoodFrameTexture,
} from './textures';
import { createPenguin, type PenguinRig } from './penguin';

// Pre-allocated scratch helpers (zero GC in render loop)
const _v3 = new THREE.Vector3();
const _v3b = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();
const _ndc = new THREE.Vector2();

const CELL_SIZE = 1.0;
const CELL_GAP = 0.08;
const BLOCK_INNER = CELL_SIZE - CELL_GAP;
const BLOCK_HEIGHT = 0.56;
const BOARD_SPAN = BOARD_SIZE * CELL_SIZE;
const BOARD_TOP_Y = 0.42;
const BLOCK_BASE_Y = BOARD_TOP_Y + 0.01;
const SHARD_COUNT = 160;
const SNOW_COUNT = 260;

interface CellVisual {
  group: THREE.Group;
  blockMesh: THREE.Mesh;
  emblemMesh: THREE.Mesh;
  fishMesh: THREE.Mesh;
  active: boolean;
  color: BlockColorId | null;
  hasFish: boolean;
  scale: number;
  targetScale: number;
  popOffsetY: number;
  popVelY: number;
  flash: number;
}

interface Shard {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createRoundedSquareShape(size: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const h = size / 2;
  const r = Math.min(radius, h * 0.45);
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

export class PenguinBlastScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;

  // Lighting & Atmosphere
  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private lanternLights: THREE.PointLight[] = [];
  private skyMat!: THREE.MeshBasicMaterial;
  private daySkyTex!: THREE.CanvasTexture;
  private auroraSkyTex!: THREE.CanvasTexture;
  private auroraRibbons: THREE.Mesh[] = [];
  private fog!: THREE.FogExp2;
  private targetMood: LightingMood = 'day';
  private moodBlend = 0; // 0 = day, 1 = aurora

  // Camera & Juice
  private phase: GamePhase = 'title';
  private pointerX = 0;
  private pointerY = 0;
  private smoothPointerX = 0;
  private smoothPointerY = 0;
  private camPos = new THREE.Vector3(0, 12.2, 8.8);
  private camTarget = new THREE.Vector3(0, 0.1, 0.45);
  private shakeIntensity = 0;
  private shakeOffset = new THREE.Vector3();

  // Raycasting
  private raycaster = new THREE.Raycaster();
  private boardPlaneMesh!: THREE.Mesh;

  // Board visuals
  private cellVisuals: CellVisual[][] = [];
  private tileHighlightMeshes: THREE.Mesh[][] = [];
  private ghostMeshes: THREE.Mesh[][] = [];
  private rowGlowMeshes: THREE.Mesh[] = [];
  private colGlowMeshes: THREE.Mesh[] = [];
  private blockMaterials = new Map<BlockColorId, THREE.MeshStandardMaterial>();
  private emblemMaterials = new Map<BlockColorId, THREE.MeshBasicMaterial>();
  private goldenFishMat!: THREE.MeshBasicMaterial;
  private ghostValidMat!: THREE.MeshStandardMaterial;
  private ghostInvalidMat!: THREE.MeshStandardMaterial;
  private clearLineMat!: THREE.MeshBasicMaterial;
  private hammerTileMat!: THREE.MeshBasicMaterial;

  // Animated Actors & Particles
  private mainPenguin!: PenguinRig;
  private babyPenguins: PenguinRig[] = [];
  private snowPoints!: THREE.Points;
  private snowPositions!: Float32Array;
  private snowSpeeds!: Float32Array;
  private shardMesh!: THREE.InstancedMesh;
  private shards: Shard[] = [];
  private boardNearFull = false;

  // Current preview state
  private currentHover: HoverPreview | null = null;
  private currentHammer: HammerPreview | null = null;

  // Cleanup tracker
  private disposables: { dispose: () => void }[] = [];
  private resizeObserver: ResizeObserver | null = null;
  private onContextLost?: (e: Event) => void;
  private onContextRestored?: () => void;
  public onWebGlUnavailable?: () => void;

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareGl();

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xcce6f6, 0.0155);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0xcce6f6);

    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 140);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Handle WebGL context loss safely
    this.onContextLost = (e: Event) => {
      e.preventDefault();
      this.cancelLoop();
    };
    this.onContextRestored = () => {
      if (!this.disposed) this.startLoop();
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.onContextRestored
    );

    // Mandatory Studio PBR RoomEnvironment reflection map on every device
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.78;
    this.track(envTex);
    pmremGenerator.dispose();

    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.buildSkyAndLights();
    this.buildWorld(maxAniso);
    this.buildBoard(maxAniso);
    this.buildPenguins();
    this.buildSnowAndShards();
    this.updateCameraTargets(true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.lastTime = performance.now();
    this.startLoop();
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private cellToWorld(r: number, c: number, out = new THREE.Vector3()): THREE.Vector3 {
    const x = (c - (BOARD_SIZE - 1) / 2) * CELL_SIZE;
    const z = (r - (BOARD_SIZE - 1) / 2) * CELL_SIZE;
    return out.set(x, BLOCK_BASE_Y, z);
  }

  private buildSkyAndLights(): void {
    // Gradient sky dome
    this.daySkyTex = this.track(createSkyGradientTexture('day'));
    this.auroraSkyTex = this.track(createSkyGradientTexture('aurora'));
    const skyGeo = this.track(new THREE.SphereGeometry(85, 32, 20));
    this.skyMat = this.track(
      new THREE.MeshBasicMaterial({
        map: this.daySkyTex,
        side: THREE.BackSide,
        fog: false,
      })
    );
    const skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(skyDome);

    // Subtle aurora ribbons (faded in during aurora mode)
    const ribbonGeo = this.track(new THREE.PlaneGeometry(54, 13, 36, 4));
    const ribbonPos = ribbonGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < ribbonPos.count; i++) {
      const x = ribbonPos.getX(i);
      const y = ribbonPos.getY(i);
      ribbonPos.setZ(i, Math.sin(x * 0.14) * 5.2 + Math.cos(y * 0.25) * 1.1);
    }
    ribbonGeo.computeVertexNormals();

    const auroraColors = [0x2df5b0, 0x38bdf8, 0xa855f7];
    auroraColors.forEach((col, idx) => {
      const mat = this.track(
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        })
      );
      const ribbon = new THREE.Mesh(ribbonGeo, mat);
      ribbon.position.set((idx - 1) * 9, 17 + idx * 1.9, -28 - idx * 4.5);
      ribbon.rotation.x = 0.25;
      ribbon.rotation.y = (idx - 1) * 0.18;
      this.auroraRibbons.push(ribbon);
      this.scene.add(ribbon);
    });

    // Warm/cool 3-point outdoor Arctic rig
    this.hemiLight = new THREE.HemisphereLight(0xbde0ff, 0x8ea9c4, 1.05);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1dc, 2.15);
    this.keyLight.position.set(11, 18, 10);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 42;
    this.keyLight.shadow.camera.left = -12;
    this.keyLight.shadow.camera.right = 12;
    this.keyLight.shadow.camera.top = 12;
    this.keyLight.shadow.camera.bottom = -12;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x88ccff, 0.85);
    this.rimLight.position.set(-12, 9, -12);
    this.scene.add(this.rimLight);
  }

  private buildWorld(maxAniso: number): void {
    const { map: snowMap, bumpMap: snowBump } = createSnowTextures(maxAniso);
    this.track(snowMap);
    this.track(snowBump);

    const snowMat = this.track(
      new THREE.MeshStandardMaterial({
        map: snowMap,
        bumpMap: snowBump,
        bumpScale: 0.08,
        roughness: 0.88,
        metalness: 0.02,
      })
    );
    const iceShelfMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xaad8f2,
        roughness: 0.22,
        metalness: 0.08,
      })
    );
    const glacierMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xd9eef9,
        roughness: 0.56,
        metalness: 0.04,
        flatShading: true,
      })
    );
    const frozenWaterMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x67b3db,
        roughness: 0.14,
        metalness: 0.28,
      })
    );

    // Wide extended frozen lake extending smoothly into horizon fog
    const lakeGeo = this.track(new THREE.CircleGeometry(78, 48));
    lakeGeo.rotateX(-Math.PI / 2);
    const lake = new THREE.Mesh(lakeGeo, frozenWaterMat);
    lake.position.y = -0.95;
    lake.receiveShadow = true;
    this.scene.add(lake);

    // Main central snow island cradling the puzzle board & penguins
    const islandGeo = this.track(new THREE.CylinderGeometry(8.8, 10.6, 1.0, 28));
    const island = new THREE.Mesh(islandGeo, iceShelfMat);
    island.position.y = -0.56;
    island.receiveShadow = true;
    this.scene.add(island);

    const snowCapGeo = this.track(new THREE.CylinderGeometry(8.45, 9.05, 0.34, 28));
    const snowCap = new THREE.Mesh(snowCapGeo, snowMat);
    snowCap.position.y = -0.14;
    snowCap.receiveShadow = true;
    this.scene.add(snowCap);

    // Flanking snowdrifts around the board for organic grounding
    const moundGeo = this.track(new THREE.SphereGeometry(1, 18, 12));
    const moundData: [number, number, number, number, number, number][] = [
      [5.75, -0.05, -0.4, 2.35, 0.55, 2.6],
      [-5.9, -0.08, -1.6, 2.05, 0.52, 2.4],
      [-5.6, -0.06, 2.2, 1.75, 0.42, 1.65],
      [5.35, -0.06, 3.1, 1.6, 0.38, 1.5],
      [0, -0.08, -5.65, 5.2, 0.65, 1.75],
    ];
    for (const [x, y, z, sx, sy, sz] of moundData) {
      const m = new THREE.Mesh(moundGeo, snowMat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.receiveShadow = true;
      m.castShadow = true;
      this.scene.add(m);
    }

    // Ring of distant faceted icebergs & snowy ridges (natural outdoor perimeter)
    const bergGeo = this.track(new THREE.ConeGeometry(1, 1, 6));
    const bergCount = 26;
    const bergMesh = new THREE.InstancedMesh(bergGeo, glacierMat, bergCount);
    bergMesh.receiveShadow = false;
    for (let i = 0; i < bergCount; i++) {
      const angle = (i / bergCount) * Math.PI * 2 + (Math.sin(i * 4.1) * 0.12);
      // Keep the front/viewer edge lower so the camera never clips a ridge
      const frontOpen = Math.sin(angle) > 0.35;
      const dist = frontOpen ? 30 + (i % 4) * 5.5 : 19 + (i % 5) * 4.2;
      const radius = frontOpen ? 3.5 + (i % 3) * 1.4 : 4.2 + (i % 4) * 1.6;
      const height = frontOpen ? 2.4 + (i % 3) * 1.2 : 5.5 + (i % 5) * 2.1;
      _v3.set(Math.cos(angle) * dist, -0.95 + height * 0.45, Math.sin(angle) * dist);
      _euler.set(0, angle * 1.7, (i % 2 === 0 ? 1 : -1) * 0.08);
      _quat.setFromEuler(_euler);
      _v3b.set(radius, height, radius * (0.75 + (i % 3) * 0.18));
      _mat4.compose(_v3, _quat, _v3b);
      bergMesh.setMatrixAt(i, _mat4);
      const shade = 0.86 + (i % 5) * 0.04;
      _color.setRGB(shade * 0.9, shade * 0.97, shade);
      bergMesh.setColorAt(i, _color);
    }
    bergMesh.instanceMatrix.needsUpdate = true;
    if (bergMesh.instanceColor) bergMesh.instanceColor.needsUpdate = true;
    bergMesh.computeBoundingSphere();
    this.scene.add(bergMesh);

    // Floating ice floes on the frozen lake
    const floeGeo = this.track(new THREE.CylinderGeometry(1, 1.12, 0.25, 7));
    const floeMesh = new THREE.InstancedMesh(floeGeo, snowMat, 14);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.22;
      const dist = 12.2 + (i % 3) * 2.8;
      _v3.set(Math.cos(a) * dist, -0.84, Math.sin(a) * dist);
      _euler.set(0, a * 2, 0);
      _quat.setFromEuler(_euler);
      const s = 1.15 + (i % 4) * 0.48;
      _v3b.set(s, 1, s * 0.82);
      _mat4.compose(_v3, _quat, _v3b);
      floeMesh.setMatrixAt(i, _mat4);
    }
    floeMesh.instanceMatrix.needsUpdate = true;
    floeMesh.computeBoundingSphere();
    this.scene.add(floeMesh);

    // Composite snow-dusted pine trees using InstancedMesh (>20 repeated items)
    this.buildPineForest(snowMat);

    // Warm wooden lantern posts flanking the board edges (grounded flush)
    this.buildLanternPost(-5.25, -4.3, 0.02);
    this.buildLanternPost(5.25, -4.3, 0.02);
  }

  private buildPineForest(snowMat: THREE.Material): void {
    const spots: [number, number, number][] = [
      [-6.8, -5.2, 1.12],
      [-5.6, -6.2, 0.92],
      [-4.1, -6.9, 1.24],
      [-2.3, -7.2, 0.86],
      [2.2, -7.1, 0.95],
      [3.9, -6.7, 1.28],
      [5.5, -6.1, 0.9],
      [6.8, -4.9, 1.15],
      [-7.5, -2.5, 0.96],
      [-7.3, 0.5, 0.82],
      [7.4, -2.1, 0.98],
      [7.3, 1.1, 0.8],
      [-10.2, -8.5, 1.3],
      [-7.4, -9.8, 1.4],
      [-3.5, -10.4, 1.2],
      [0.2, -10.8, 1.45],
      [4.2, -10.2, 1.25],
      [8.1, -9.4, 1.38],
      [10.8, -7.8, 1.22],
      [-11.8, -4.5, 1.15],
      [11.6, -4.1, 1.18],
      [-12.4, -0.5, 1.1],
      [12.4, -0.4, 1.05],
    ];
    const count = spots.length;

    const trunkGeo = this.track(new THREE.CylinderGeometry(0.11, 0.16, 0.65, 8));
    const trunkMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x5c4230, roughness: 0.92 })
    );
    const tierGeo = this.track(new THREE.ConeGeometry(0.75, 1.05, 8));
    const pineMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.82,
        flatShading: true,
      })
    );
    const capGeo = this.track(new THREE.ConeGeometry(0.5, 0.42, 8));

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const lowerTiers = new THREE.InstancedMesh(tierGeo, pineMat, count);
    const midTiers = new THREE.InstancedMesh(tierGeo, pineMat, count);
    const topTiers = new THREE.InstancedMesh(tierGeo, pineMat, count);
    const caps = new THREE.InstancedMesh(capGeo, snowMat, count);
    trunks.castShadow = !this.isSoftwareGl;
    lowerTiers.castShadow = !this.isSoftwareGl;
    midTiers.castShadow = !this.isSoftwareGl;
    topTiers.castShadow = !this.isSoftwareGl;

    const baseY = -0.02;
    spots.forEach(([x, z, s], i) => {
      const rotY = i * 1.17;
      _euler.set(0, rotY, 0);
      _quat.setFromEuler(_euler);

      // Trunk
      _v3.set(x, baseY + 0.32 * s, z);
      _v3b.set(s, s, s);
      _mat4.compose(_v3, _quat, _v3b);
      trunks.setMatrixAt(i, _mat4);

      // Lower foliage
      _v3.set(x, baseY + 0.82 * s, z);
      _v3b.set(s * 1.08, s * 0.95, s * 1.08);
      _mat4.compose(_v3, _quat, _v3b);
      lowerTiers.setMatrixAt(i, _mat4);

      // Mid foliage
      _v3.set(x, baseY + 1.38 * s, z);
      _v3b.set(s * 0.82, s * 0.88, s * 0.82);
      _mat4.compose(_v3, _quat, _v3b);
      midTiers.setMatrixAt(i, _mat4);

      // Top foliage
      _v3.set(x, baseY + 1.88 * s, z);
      _v3b.set(s * 0.56, s * 0.78, s * 0.56);
      _mat4.compose(_v3, _quat, _v3b);
      topTiers.setMatrixAt(i, _mat4);

      // Snow cap
      _v3.set(x, baseY + 2.15 * s, z);
      _v3b.set(s * 0.62, s * 0.72, s * 0.62);
      _mat4.compose(_v3, _quat, _v3b);
      caps.setMatrixAt(i, _mat4);

      // Subtle cool-pine tint variation per tree
      const g = 0.36 + (i % 4) * 0.045;
      _color.setRGB(0.14 + (i % 3) * 0.02, g, 0.31 + (i % 3) * 0.025);
      lowerTiers.setColorAt(i, _color);
      midTiers.setColorAt(i, _color);
      topTiers.setColorAt(i, _color);
    });

    [trunks, lowerTiers, midTiers, topTiers, caps].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      this.scene.add(im);
    });
  }

  private buildLanternPost(x: number, z: number, groundY: number): void {
    const group = new THREE.Group();
    group.position.set(x, groundY, z);

    const woodMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x5c3e2b, roughness: 0.88 })
    );
    const metalMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x2a3b4f, roughness: 0.38, metalness: 0.72 })
    );
    const glowMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xffd580,
        emissive: 0xffa726,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      })
    );

    // Base plinth + pole + arm + hanging lantern
    const plinth = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.24, 0.3, 0.18, 8)),
      metalMat
    );
    plinth.position.y = 0.09;
    group.add(plinth);

    const pole = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.08, 0.11, 2.15, 8)),
      woodMat
    );
    pole.position.y = 1.15;
    pole.castShadow = true;
    group.add(pole);

    const arm = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.55, 0.09, 0.09)),
      woodMat
    );
    arm.position.set(x < 0 ? 0.24 : -0.24, 2.12, 0);
    group.add(arm);

    const bulb = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.14, 0.12, 0.28, 6)),
      glowMat
    );
    bulb.position.set(x < 0 ? 0.44 : -0.44, 1.88, 0);
    group.add(bulb);

    const roof = new THREE.Mesh(
      this.track(new THREE.ConeGeometry(0.22, 0.18, 6)),
      metalMat
    );
    roof.position.set(x < 0 ? 0.44 : -0.44, 2.09, 0);
    group.add(roof);

    const ptLight = new THREE.PointLight(0xffb454, 1.6, 8.5, 1.6);
    ptLight.position.set(x < 0 ? 0.44 : -0.44, 1.85, 0);
    group.add(ptLight);
    this.lanternLights.push(ptLight);

    this.scene.add(group);
  }

  private buildBoard(maxAniso: number): void {
    const woodTex = this.track(createWoodFrameTexture(maxAniso));
    const iceBump = this.track(createIceBlockBumpTexture(maxAniso));
    const shadowTex = this.track(createContactShadowTexture());

    // Soft contact shadow directly under the board deck
    const boardShadow = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(BOARD_SPAN + 2.4, BOARD_SPAN + 2.4)),
      this.track(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.42,
        })
      )
    );
    boardShadow.rotation.x = -Math.PI / 2;
    boardShadow.position.y = 0.04;
    this.scene.add(boardShadow);

    // Outer carved wood/slate glacier deck frame
    const frameSize = BOARD_SPAN + 0.86;
    const frameShape = createRoundedSquareShape(frameSize, 0.48);
    const frameGeo = this.track(
      new THREE.ExtrudeGeometry(frameShape, {
        depth: 0.48,
        bevelEnabled: true,
        bevelThickness: 0.09,
        bevelSize: 0.08,
        bevelSegments: 3,
      })
    );
    frameGeo.rotateX(Math.PI / 2);
    const frameMat = this.track(
      new THREE.MeshStandardMaterial({
        map: woodTex,
        color: 0xffffff,
        roughness: 0.52,
        metalness: 0.14,
      })
    );
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    frameMesh.position.y = BOARD_TOP_Y + 0.04;
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    this.scene.add(frameMesh);

    // Inner recessed frosted slate bed
    const innerGeo = this.track(
      new THREE.BoxGeometry(BOARD_SPAN + 0.18, 0.14, BOARD_SPAN + 0.18)
    );
    const innerMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x1e354d,
        roughness: 0.72,
        metalness: 0.12,
      })
    );
    const innerBed = new THREE.Mesh(innerGeo, innerMat);
    innerBed.position.y = BOARD_TOP_Y - 0.05;
    innerBed.receiveShadow = true;
    this.scene.add(innerBed);

    // Subtle snow frosting patches on the outer corners of the frame
    const frostMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xf4f9fd, roughness: 0.88 })
    );
    const frostGeo = this.track(new THREE.SphereGeometry(0.45, 14, 10));
    const corners: [number, number, number, number][] = [
      [-BOARD_SPAN / 2 - 0.18, -BOARD_SPAN / 2 - 0.25, 1.35, 0.52],
      [BOARD_SPAN / 2 + 0.18, -BOARD_SPAN / 2 - 0.22, 1.1, 0.44],
      [-BOARD_SPAN / 2 - 0.24, BOARD_SPAN / 2 + 0.16, 0.95, 0.36],
      [BOARD_SPAN / 2 + 0.2, BOARD_SPAN / 2 + 0.2, 1.2, 0.4],
    ];
    corners.forEach(([x, z, sx, sy]) => {
      const puff = new THREE.Mesh(frostGeo, frostMat);
      puff.position.set(x, BOARD_TOP_Y + 0.09, z);
      puff.scale.set(sx, sy, 0.65);
      puff.receiveShadow = true;
      this.scene.add(puff);
    });

    // Recessed alternating frosted ice tile cells
    const tileGeo = this.track(new THREE.BoxGeometry(BLOCK_INNER, 0.06, BLOCK_INNER));
    const tileLightMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x2c4b69,
        roughness: 0.55,
        metalness: 0.12,
      })
    );
    const tileDarkMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x243e59,
        roughness: 0.58,
        metalness: 0.1,
      })
    );

    const hlGeo = this.track(new THREE.PlaneGeometry(BLOCK_INNER + 0.02, BLOCK_INNER + 0.02));
    hlGeo.rotateX(-Math.PI / 2);

    this.hammerTileMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xff6b57,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );

    // Block geometry (rounded bevel cube, bottom-centered flush at y = 0!)
    const blockShape = createRoundedSquareShape(BLOCK_INNER * 0.94, 0.15);
    const blockGeo = this.track(
      new THREE.ExtrudeGeometry(blockShape, {
        depth: BLOCK_HEIGHT - 0.12,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.045,
        bevelSegments: 3,
      })
    );
    blockGeo.rotateX(-Math.PI / 2);
    blockGeo.translate(0, 0.06, 0);

    const emblemGeo = this.track(new THREE.PlaneGeometry(BLOCK_INNER * 0.66, BLOCK_INNER * 0.66));
    emblemGeo.rotateX(-Math.PI / 2);

    const fishDecalGeo = this.track(
      new THREE.PlaneGeometry(BLOCK_INNER * 0.86, BLOCK_INNER * 0.86)
    );
    fishDecalGeo.rotateX(-Math.PI / 2);

    const goldenFishTex = this.track(createBlockEmblemTexture('golden_fish', maxAniso));
    this.goldenFishMat = this.track(
      new THREE.MeshBasicMaterial({
        map: goldenFishTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );

    // Pre-build shared PBR materials per block color
    (Object.keys(BLOCK_PALETTE) as BlockColorId[]).forEach((id) => {
      const entry = BLOCK_PALETTE[id];
      const mat = this.track(
        new THREE.MeshStandardMaterial({
          color: entry.number,
          emissive: entry.emissive,
          emissiveIntensity: 0.14,
          bumpMap: iceBump,
          bumpScale: 0.025,
          roughness: 0.22,
          metalness: 0.08,
        })
      );
      this.blockMaterials.set(id, mat);

      const embTex = this.track(createBlockEmblemTexture(entry.emblem, maxAniso));
      const embMat = this.track(
        new THREE.MeshBasicMaterial({
          map: embTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.82,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      this.emblemMaterials.set(id, embMat);
    });

    this.ghostValidMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.56,
        roughness: 0.18,
        depthWrite: false,
      })
    );
    this.ghostInvalidMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.42,
        roughness: 0.25,
        depthWrite: false,
      })
    );
    this.clearLineMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );

    // Row & column clear-preview glow strips
    const rowGlowGeo = this.track(new THREE.BoxGeometry(BOARD_SPAN + 0.06, 0.09, CELL_SIZE - 0.02));
    const colGlowGeo = this.track(new THREE.BoxGeometry(CELL_SIZE - 0.02, 0.09, BOARD_SPAN + 0.06));
    for (let i = 0; i < BOARD_SIZE; i++) {
      const z = (i - (BOARD_SIZE - 1) / 2) * CELL_SIZE;
      const rMesh = new THREE.Mesh(rowGlowGeo, this.clearLineMat);
      rMesh.position.set(0, BLOCK_BASE_Y + BLOCK_HEIGHT + 0.03, z);
      rMesh.visible = false;
      this.scene.add(rMesh);
      this.rowGlowMeshes.push(rMesh);

      const x = (i - (BOARD_SIZE - 1) / 2) * CELL_SIZE;
      const cMesh = new THREE.Mesh(colGlowGeo, this.clearLineMat);
      cMesh.position.set(x, BLOCK_BASE_Y + BLOCK_HEIGHT + 0.03, 0);
      cMesh.visible = false;
      this.scene.add(cMesh);
      this.colGlowMeshes.push(cMesh);
    }

    // Build 8x8 tile & block pools
    const ghostGeo = this.track(new THREE.BoxGeometry(BLOCK_INNER * 0.96, BLOCK_HEIGHT * 0.92, BLOCK_INNER * 0.96));
    for (let r = 0; r < BOARD_SIZE; r++) {
      this.cellVisuals[r] = [];
      this.tileHighlightMeshes[r] = [];
      this.ghostMeshes[r] = [];

      for (let c = 0; c < BOARD_SIZE; c++) {
        const pos = this.cellToWorld(r, c, new THREE.Vector3());

        // Base grid tile
        const tile = new THREE.Mesh(
          tileGeo,
          (r + c) % 2 === 0 ? tileLightMat : tileDarkMat
        );
        tile.position.set(pos.x, BOARD_TOP_Y - 0.01, pos.z);
        tile.receiveShadow = true;
        this.scene.add(tile);

        // Tile highlight (used by hammer 3x3 target preview)
        const hl = new THREE.Mesh(hlGeo, this.hammerTileMat);
        hl.position.set(pos.x, BOARD_TOP_Y + 0.03, pos.z);
        hl.visible = false;
        this.scene.add(hl);
        this.tileHighlightMeshes[r][c] = hl;

        // Ghost preview block
        const ghost = new THREE.Mesh(ghostGeo, this.ghostValidMat);
        ghost.position.set(pos.x, BLOCK_BASE_Y + BLOCK_HEIGHT * 0.46, pos.z);
        ghost.visible = false;
        this.scene.add(ghost);
        this.ghostMeshes[r][c] = ghost;

        // Pooled placed block group
        const group = new THREE.Group();
        group.position.set(pos.x, BLOCK_BASE_Y, pos.z);
        group.visible = false;

        const blockMesh = new THREE.Mesh(blockGeo, this.blockMaterials.get('glacier')!);
        blockMesh.castShadow = !this.isSoftwareGl;
        blockMesh.receiveShadow = true;
        group.add(blockMesh);

        const emblemMesh = new THREE.Mesh(
          emblemGeo,
          this.emblemMaterials.get('glacier')!
        );
        emblemMesh.position.y = BLOCK_HEIGHT + 0.008;
        group.add(emblemMesh);

        const fishMesh = new THREE.Mesh(fishDecalGeo, this.goldenFishMat);
        fishMesh.position.y = BLOCK_HEIGHT + 0.016;
        fishMesh.visible = false;
        group.add(fishMesh);

        this.scene.add(group);
        this.cellVisuals[r][c] = {
          group,
          blockMesh,
          emblemMesh,
          fishMesh,
          active: false,
          color: null,
          hasFish: false,
          scale: 0,
          targetScale: 0,
          popOffsetY: 0,
          popVelY: 0,
          flash: 0,
        };
      }
    }

    // Invisible simplified raycast proxy plane covering the exact 8x8 board
    const rayGeo = this.track(new THREE.PlaneGeometry(BOARD_SPAN + 0.8, BOARD_SPAN + 0.8));
    rayGeo.rotateX(-Math.PI / 2);
    this.boardPlaneMesh = new THREE.Mesh(
      rayGeo,
      this.track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    this.boardPlaneMesh.position.y = BLOCK_BASE_Y + 0.1;
    this.scene.add(this.boardPlaneMesh);
  }

  private buildPenguins(): void {
    const shadowTex = this.track(createContactShadowTexture());

    // Hero mascot Pipi standing proudly on top of the right snow bank beside the board
    this.mainPenguin = createPenguin({
      scale: 1.18,
      withBeanie: true,
      scarfColor: 0xe85346,
      beanieColor: 0x2679c7,
      shadowTexture: shadowTex,
    });
    this.mainPenguin.root.position.set(5.48, 0.48, -0.25);
    this.mainPenguin.root.rotation.y = -0.58;
    this.scene.add(this.mainPenguin.root);
    this.mainPenguin.setMood('wave');

    // Two smaller cheering baby penguins on the left snow bank
    const baby1 = createPenguin({
      scale: 0.72,
      withBeanie: false,
      scarfColor: 0xf5a623,
      shadowTexture: shadowTex,
    });
    baby1.root.position.set(-5.42, 0.41, -1.25);
    baby1.root.rotation.y = 0.62;
    this.scene.add(baby1.root);
    this.babyPenguins.push(baby1);

    const baby2 = createPenguin({
      scale: 0.62,
      withBeanie: true,
      scarfColor: 0x20bf8c,
      beanieColor: 0x8e63ea,
      shadowTexture: shadowTex,
    });
    baby2.root.position.set(-5.2, 0.28, 1.35);
    baby2.root.rotation.y = 0.85;
    this.scene.add(baby2.root);
    this.babyPenguins.push(baby2);
  }

  private buildSnowAndShards(): void {
    // Gently falling snow flurries
    const flakeTex = this.track(createSnowflakeSpriteTexture());
    this.snowPositions = new Float32Array(SNOW_COUNT * 3);
    this.snowSpeeds = new Float32Array(SNOW_COUNT);
    for (let i = 0; i < SNOW_COUNT; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 34;
      this.snowPositions[i * 3 + 1] = Math.random() * 18;
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 28;
      this.snowSpeeds[i] = 0.85 + Math.random() * 1.4;
    }
    const snowGeo = this.track(new THREE.BufferGeometry());
    snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    const snowMat = this.track(
      new THREE.PointsMaterial({
        map: flakeTex,
        size: 0.34,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
      })
    );
    this.snowPoints = new THREE.Points(snowGeo, snowMat);
    this.scene.add(this.snowPoints);

    // Pooled beveled ice shards for line-clear & hammer shatter bursts
    const shardGeo = this.track(new THREE.OctahedronGeometry(0.18, 0));
    const shardMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.18,
        metalness: 0.12,
      })
    );
    this.shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_COUNT);
    this.shardMesh.frustumCulled = false;
    this.shardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < SHARD_COUNT; i++) {
      this.shards.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.8,
        scale: 0,
      });
      _mat4.makeScale(0, 0, 0);
      this.shardMesh.setMatrixAt(i, _mat4);
      this.shardMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;
    if (this.shardMesh.instanceColor) this.shardMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.shardMesh);
  }

  private spawnShardBurst(
    r: number,
    c: number,
    colorHex: number,
    count = 5,
    extraLift = 0
  ): void {
    this.cellToWorld(r, c, _v3);
    let spawned = 0;
    for (let i = 0; i < SHARD_COUNT && spawned < count; i++) {
      const sh = this.shards[i];
      if (sh.active) continue;
      sh.active = true;
      sh.life = 0;
      sh.maxLife = 0.52 + Math.random() * 0.42;
      sh.pos.set(
        _v3.x + (Math.random() - 0.5) * 0.55,
        _v3.y + 0.3 + Math.random() * 0.25,
        _v3.z + (Math.random() - 0.5) * 0.55
      );
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 3.8;
      sh.vel.set(
        Math.cos(ang) * spd,
        4.2 + Math.random() * 4.4 + extraLift,
        Math.sin(ang) * spd
      );
      sh.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      sh.rotVel.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      );
      sh.scale = 0.7 + Math.random() * 0.75;
      _color.setHex(colorHex);
      if (spawned % 3 === 0) _color.lerp(new THREE.Color(0xffffff), 0.45);
      this.shardMesh.setColorAt(i, _color);
      spawned++;
    }
    if (spawned > 0 && this.shardMesh.instanceColor) {
      this.shardMesh.instanceColor.needsUpdate = true;
    }
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase === 'title') {
      this.mainPenguin.setMood('wave');
      this.babyPenguins.forEach((b) => b.setMood('wave'));
    } else if (phase === 'gameover') {
      this.mainPenguin.setMood('sad');
      this.babyPenguins.forEach((b) => b.setMood('sad'));
    } else if (phase === 'playing') {
      this.mainPenguin.setMood(this.boardNearFull ? 'nervous' : 'idle');
      this.babyPenguins.forEach((b) => b.setMood('idle'));
    }
  }

  public setLightingMood(mood: LightingMood): void {
    this.targetMood = mood;
  }

  public setPointerNormalized(nx: number, ny: number): void {
    this.pointerX = THREE.MathUtils.clamp(nx, -1, 1);
    this.pointerY = THREE.MathUtils.clamp(ny, -1, 1);
  }

  public syncBoard(grid: BoardGrid, fillRatio: number, animatePopCells?: GridCoord[]): void {
    this.boardNearFull = fillRatio > 0.72;
    const popSet = new Set(animatePopCells?.map((p) => `${p.r},${p.c}`) ?? []);

    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const data = grid[r][c];
        const vis = this.cellVisuals[r][c];

        if (data) {
          const mat = this.blockMaterials.get(data.color)!;
          const embMat = this.emblemMaterials.get(data.color)!;
          vis.blockMesh.material = mat;
          vis.emblemMesh.material = embMat;
          vis.emblemMesh.visible = !data.hasFish;
          vis.fishMesh.visible = Boolean(data.hasFish);

          if (!vis.active) {
            vis.active = true;
            vis.group.visible = true;
            vis.scale = popSet.has(`${r},${c}`) ? 0.35 : 0.72;
            vis.popOffsetY = popSet.has(`${r},${c}`) ? 0.45 : 0;
            vis.popVelY = 0;
          } else if (popSet.has(`${r},${c}`)) {
            vis.scale = 0.75;
            vis.popOffsetY = 0.32;
            vis.popVelY = 0;
          }
          vis.color = data.color;
          vis.hasFish = Boolean(data.hasFish);
          vis.targetScale = 1;
        } else {
          vis.active = false;
          vis.color = null;
          vis.hasFish = false;
          vis.targetScale = 0;
        }
      }
    }

    if (this.phase === 'playing' && animatePopCells && animatePopCells.length > 0) {
      this.mainPenguin.setMood('hop', 0.8);
    }
  }

  public triggerClearEffect(ev: ClearEvent): void {
    const lines = ev.rows.length + ev.cols.length;
    const intensity = Math.min(3.5, lines + (ev.combo - 1) * 0.6 + (ev.allClear ? 1.5 : 0));
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.14 + intensity * 0.08);

    for (const item of ev.clearedCells) {
      const hex = item.hasFish ? 0xffd166 : BLOCK_PALETTE[item.color].number;
      this.spawnShardBurst(item.r, item.c, hex, item.hasFish ? 8 : 4, intensity * 0.5);
    }

    if (ev.allClear) {
      this.mainPenguin.setMood('celebrate', 3);
      this.babyPenguins.forEach((b) => b.setMood('celebrate', 2));
    } else if (ev.combo >= 2 || lines >= 2) {
      this.mainPenguin.setMood('celebrate', Math.min(3, Math.max(lines, ev.combo)));
      this.babyPenguins.forEach((b) => b.setMood('hop', 1.4));
    } else {
      this.mainPenguin.setMood('celebrate', 1);
      this.babyPenguins.forEach((b) => b.setMood('hop', 0.9));
    }
  }

  public triggerHammerEffect(
    cells: { r: number; c: number; color: BlockColorId; hasFish: boolean }[]
  ): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.36);
    for (const item of cells) {
      const hex = item.hasFish ? 0xffd166 : BLOCK_PALETTE[item.color].number;
      this.spawnShardBurst(item.r, item.c, hex, 7, 1.4);
    }
    this.mainPenguin.setMood('celebrate', 1.6);
    this.babyPenguins.forEach((b) => b.setMood('hop', 1.2));
  }

  public setHoverPreview(preview: HoverPreview | null): void {
    this.currentHover = preview;

    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        this.ghostMeshes[r][c].visible = false;
      }
    }
    this.rowGlowMeshes.forEach((m) => (m.visible = false));
    this.colGlowMeshes.forEach((m) => (m.visible = false));

    if (!preview) return;

    if (preview.valid) {
      const hex = BLOCK_PALETTE[preview.color].number;
      this.ghostValidMat.color.setHex(hex);
      this.ghostValidMat.emissive.setHex(hex);
    }

    const mat = preview.valid ? this.ghostValidMat : this.ghostInvalidMat;
    for (const cell of preview.cells) {
      if (cell.r >= 0 && cell.r < BOARD_SIZE && cell.c >= 0 && cell.c < BOARD_SIZE) {
        const g = this.ghostMeshes[cell.r][cell.c];
        g.material = mat;
        g.visible = true;
      }
    }

    if (preview.valid) {
      preview.clearRows.forEach((r) => {
        if (this.rowGlowMeshes[r]) this.rowGlowMeshes[r].visible = true;
      });
      preview.clearCols.forEach((c) => {
        if (this.colGlowMeshes[c]) this.colGlowMeshes[c].visible = true;
      });
      if (preview.clearRows.length > 0 || preview.clearCols.length > 0) {
        this.mainPenguin.setMood('excited');
      }
    }
  }

  public setHammerPreview(preview: HammerPreview | null): void {
    this.currentHammer = preview;
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        this.tileHighlightMeshes[r][c].visible = false;
      }
    }
    if (!preview) return;
    for (const cell of preview.cells) {
      if (cell.r >= 0 && cell.r < BOARD_SIZE && cell.c >= 0 && cell.c < BOARD_SIZE) {
        this.tileHighlightMeshes[cell.r][cell.c].visible = true;
      }
    }
  }

  /** Converts client pointer coordinates to continuous board grid space (float r, c) */
  public screenToGridFloat(
    clientX: number,
    clientY: number
  ): { r: number; c: number; inside: boolean } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_ndc, this.camera);
    const hits = this.raycaster.intersectObject(this.boardPlaneMesh, false);
    if (hits.length === 0) return null;

    const pt = hits[0].point;
    const c = pt.x / CELL_SIZE + (BOARD_SIZE - 1) / 2;
    const r = pt.z / CELL_SIZE + (BOARD_SIZE - 1) / 2;
    const inside = r >= -0.8 && r <= BOARD_SIZE - 0.2 && c >= -0.8 && c <= BOARD_SIZE - 0.2;
    return { r, c, inside };
  }

  /** Projects a board cell into viewport percentage coordinates for floating popups */
  public projectCellToPercent(r: number, c: number): { xPct: number; yPct: number } {
    this.cellToWorld(r, c, _v3);
    _v3.y += 1.05;
    _v3.project(this.camera);
    return {
      xPct: ((_v3.x + 1) / 2) * 100,
      yPct: ((-_v3.y + 1) / 2) * 100,
    };
  }

  private updateCameraTargets(instant = false, dt = 1 / 60): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);

    // Pull camera smoothly back on narrow portrait viewports so entire 8x8 board stays huge & visible
    const narrowScale = aspect < 1 ? Math.min(1.68, 1.08 / Math.max(0.55, aspect)) : aspect < 1.25 ? 1.16 : 1.0;
    const yOffsetForTray = this.phase === 'playing' ? 1.05 : 0.25;

    let desiredX = 0;
    let desiredY = (this.phase === 'title' ? 10.6 : 12.6) * narrowScale;
    let desiredZ = (this.phase === 'title' ? 10.8 : 8.55) * narrowScale;
    let targetX = 0;
    let targetY = 0.2;
    let targetZ = this.phase === 'title' ? -0.35 : yOffsetForTray;

    if (this.phase === 'title') {
      const orbit = Math.sin(this.elapsed * 0.26) * 2.9;
      desiredX = orbit;
      desiredZ = (10.6 + Math.cos(this.elapsed * 0.2) * 0.55) * narrowScale;
      targetX = 0.2;
    } else {
      desiredX = this.smoothPointerX * 0.65;
      desiredZ += this.smoothPointerY * 0.35;
    }

    if (instant) {
      this.camPos.set(desiredX, desiredY, desiredZ);
      this.camTarget.set(targetX, targetY, targetZ);
    } else {
      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, desiredX, 3.6, dt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, desiredY, 3.6, dt);
      this.camPos.z = THREE.MathUtils.damp(this.camPos.z, desiredZ, 3.6, dt);
      this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, targetX, 4.0, dt);
      this.camTarget.y = THREE.MathUtils.damp(this.camTarget.y, targetY, 4.0, dt);
      this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, targetZ, 4.0, dt);
    }
  }

  private step(dt: number): void {
    this.elapsed += dt;
    this.smoothPointerX = THREE.MathUtils.damp(this.smoothPointerX, this.pointerX, 5, dt);
    this.smoothPointerY = THREE.MathUtils.damp(this.smoothPointerY, this.pointerY, 5, dt);

    // Smooth day <-> aurora twilight transition
    const desiredBlend = this.targetMood === 'aurora' ? 1 : 0;
    this.moodBlend = THREE.MathUtils.damp(this.moodBlend, desiredBlend, 2.8, dt);
    if (this.moodBlend > 0.5 && this.skyMat.map !== this.auroraSkyTex) {
      this.skyMat.map = this.auroraSkyTex;
      this.skyMat.needsUpdate = true;
    } else if (this.moodBlend <= 0.5 && this.skyMat.map !== this.daySkyTex) {
      this.skyMat.map = this.daySkyTex;
      this.skyMat.needsUpdate = true;
    }

    const dayFog = 0xcce6f6;
    const nightFog = 0x102845;
    _color.setHex(dayFog).lerp(new THREE.Color(nightFog), this.moodBlend);
    this.fog.color.copy(_color);
    (this.scene.background as THREE.Color).copy(_color);

    this.keyLight.intensity = THREE.MathUtils.lerp(2.15, 0.72, this.moodBlend);
    this.keyLight.color.setHex(0xfff1dc).lerp(new THREE.Color(0x8ec5ff), this.moodBlend);
    this.hemiLight.intensity = THREE.MathUtils.lerp(1.05, 0.62, this.moodBlend);
    this.hemiLight.color.setHex(0xbde0ff).lerp(new THREE.Color(0x2e6f9e), this.moodBlend);
    this.rimLight.intensity = THREE.MathUtils.lerp(0.85, 1.35, this.moodBlend);
    this.rimLight.color.setHex(0x88ccff).lerp(new THREE.Color(0x34d399), this.moodBlend);
    this.lanternLights.forEach((l) => {
      l.intensity = THREE.MathUtils.lerp(1.5, 4.2, this.moodBlend);
    });
    this.auroraRibbons.forEach((r, idx) => {
      const mat = r.material as THREE.MeshBasicMaterial;
      mat.opacity = this.moodBlend * (0.18 + Math.sin(this.elapsed * 0.7 + idx * 1.4) * 0.06);
      r.position.x = (idx - 1) * 9 + Math.sin(this.elapsed * 0.25 + idx) * 2.5;
    });

    // Camera framing + decaying impact shake
    this.updateCameraTargets(false, dt);
    if (this.shakeIntensity > 0.002) {
      this.shakeOffset.set(
        (Math.random() - 0.5) * this.shakeIntensity,
        (Math.random() - 0.5) * this.shakeIntensity * 0.7,
        (Math.random() - 0.5) * this.shakeIntensity
      );
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 11, dt);
    } else {
      this.shakeOffset.set(0, 0, 0);
      this.shakeIntensity = 0;
    }
    this.camera.position.copy(this.camPos).add(this.shakeOffset);
    this.camera.lookAt(this.camTarget);

    // Subtle pulsing shimmer on clear-line preview glow
    if (
      this.currentHover?.valid &&
      (this.currentHover.clearRows.length > 0 || this.currentHover.clearCols.length > 0)
    ) {
      this.clearLineMat.opacity = 0.36 + Math.sin(this.elapsed * 12) * 0.18;
    }
    if (this.currentHammer) {
      this.hammerTileMat.opacity = 0.42 + Math.sin(this.elapsed * 10) * 0.16;
    }

    // Animate block scales & placement bounce
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const vis = this.cellVisuals[r][c];
        if (!vis.group.visible) continue;
        vis.scale = THREE.MathUtils.damp(vis.scale, vis.targetScale, 15, dt);
        vis.popOffsetY = THREE.MathUtils.damp(vis.popOffsetY, 0, 14, dt);
        if (vis.scale < 0.03 && !vis.active) {
          vis.group.visible = false;
        } else {
          vis.group.scale.set(vis.scale, vis.scale, vis.scale);
          const pos = this.cellToWorld(r, c, _v3);
          vis.group.position.set(pos.x, BLOCK_BASE_Y + vis.popOffsetY, pos.z);
        }
      }
    }

    // Animate penguins
    this.mainPenguin.update(dt, this.elapsed, this.smoothPointerX);
    this.babyPenguins.forEach((b, i) =>
      b.update(dt, this.elapsed + i * 1.3, this.smoothPointerX * 0.8)
    );

    // Falling snow flurries
    const attr = this.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < SNOW_COUNT; i++) {
      const idx = i * 3;
      this.snowPositions[idx] += Math.sin(this.elapsed * 0.55 + i) * 0.35 * dt;
      this.snowPositions[idx + 1] -= this.snowSpeeds[i] * dt;
      if (this.snowPositions[idx + 1] < -0.5) {
        this.snowPositions[idx + 1] = 17 + Math.random() * 2;
        this.snowPositions[idx] = (Math.random() - 0.5) * 34;
        this.snowPositions[idx + 2] = (Math.random() - 0.5) * 28;
      }
    }
    attr.needsUpdate = true;

    // Pooled ice-shard physics
    let anyShardMoved = false;
    for (let i = 0; i < SHARD_COUNT; i++) {
      const sh = this.shards[i];
      if (!sh.active) continue;
      anyShardMoved = true;
      sh.life += dt;
      if (sh.life >= sh.maxLife) {
        sh.active = false;
        _mat4.makeScale(0, 0, 0);
        this.shardMesh.setMatrixAt(i, _mat4);
        continue;
      }
      sh.vel.y -= 17.5 * dt;
      sh.pos.addScaledVector(sh.vel, dt);
      if (sh.pos.y < 0.08 && sh.vel.y < 0) {
        sh.pos.y = 0.08;
        sh.vel.y *= -0.35;
        sh.vel.x *= 0.7;
        sh.vel.z *= 0.7;
      }
      sh.rot.addScaledVector(sh.rotVel, dt);
      const t = sh.life / sh.maxLife;
      const s = sh.scale * (1 - t * t);
      _euler.set(sh.rot.x, sh.rot.y, sh.rot.z);
      _quat.setFromEuler(_euler);
      _v3b.set(s, s * 1.15, s * 0.65);
      _mat4.compose(sh.pos, _quat, _v3b);
      this.shardMesh.setMatrixAt(i, _mat4);
    }
    if (anyShardMoved) {
      this.shardMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.step(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private cancelLoop(): void {
    if (this.frameId) {
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.frameId = 0;
    }
  }

  public handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.updateCameraTargets(true);
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelLoop();
    this.resizeObserver?.disconnect();
    if (this.onContextLost) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    }
    if (this.onContextRestored) {
      this.renderer.domElement.removeEventListener(
        'webglcontextrestored',
        this.onContextRestored
      );
    }
    this.mainPenguin.dispose();
    this.babyPenguins.forEach((b) => b.dispose());
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
