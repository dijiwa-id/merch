import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export type Technique = "UV_PRINT" | "DTF" | "LASER_ENGRAVE" | "EMBOSS" | "EMBROIDERY" | "3D_PRINT";

export interface Viewer {
  load(key: string): Promise<void>;
  setColor(hex: string): void;
  setArtwork(art: HTMLCanvasElement | null, technique: Technique): void;
  setView(v: "front" | "hero" | "close"): void;
  setAutoRotate(on: boolean): void;
  snapshot(): Promise<Blob>;
  dispose(): void;
}

/** Models without a tintable part, with the colour of their print surface: hide the swatches and check ink contrast against this. */
export const FIXED_COLOR: Record<string, string> = { coaster: "#7A5238", board: "#D9B98A", mirror: "#E3C48C", stand: "#E3C48C", diffuser: "#F3ECDC", clicker: "#D9B98A", keychain: "#F4F8F7", pouch: "#F1EBDD", usb: "#7A5238", woodtag: "#D9B98A", jar: "#F3ECDC", stamp: "#E3C48C", slice: "#DDBE92", crystal: "#F4F8F7", pin: "#E3C48C" };

type Look = THREE.MeshPhysicalMaterialParameters & {
  /** Share of the product colour; a second value mixes towards white. */
  tint?: number;
  lift?: number;
  /** Texture names in /textures, with tiles per 10 cm. */
  map_?: string;
  normal_?: string;
  tiles?: number;
  bump?: number;
};

const cloth = { roughness: 0.92, sheen: 0.35, sheenRoughness: 0.6, sheenColor: 0xffffff, side: THREE.DoubleSide } as const;
const metal = { metalness: 1, envMapIntensity: 1.15 } as const;

/** Look of every material name used in public/models. */
const LOOKS: Record<string, Look> = {
  base_powder: { tint: 1, roughness: 0.46, normal_: "powder", tiles: 2.2, bump: 0.9, clearcoat: 0.12, clearcoatRoughness: 0.5 },
  base_ceramic: { tint: 1, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.05 },
  base_plastic: { tint: 1, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 },
  base_resin: { tint: 1, roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.22 },
  base_paper: { tint: 1, roughness: 0.72, normal_: "paper", tiles: 2.4, bump: 0.35 },
  base_paper_inner: { tint: 0.86, roughness: 0.8, normal_: "paper", tiles: 2.4, bump: 0.35 },
  base_linen: { tint: 1, roughness: 0.82, map_: "canvas", normal_: "canvas", tiles: 3, bump: 1 },
  base_canvas: { tint: 1, ...cloth, map_: "canvas", normal_: "canvas", tiles: 2.4, bump: 0.75 },
  base_webbing: { tint: 0.97, ...cloth, map_: "webbing", normal_: "webbing", tiles: 4, bump: 0.9 },
  base_jersey: { tint: 1, ...cloth, map_: "jersey", normal_: "jersey", tiles: 2.6, bump: 0.7 },
  base_rib: { tint: 0.96, ...cloth, map_: "jersey", normal_: "jersey", tiles: 1.6, bump: 1.3 },
  base_twill: { tint: 1, ...cloth, map_: "twill", normal_: "twill", tiles: 3.2, bump: 0.8 },
  base_plush: { tint: 1, roughness: 1, sheen: 1, sheenRoughness: 0.38, sheenColor: 0xffffff, map_: "plush", normal_: "plush", tiles: 1.5, bump: 1 },
  base_waffle: { tint: 1, ...cloth, map_: "waffle", normal_: "waffle", tiles: 1.5, bump: 1.2 },
  base_leaf: { tint: 1, ...cloth, map_: "canvas", normal_: "canvas", tiles: 6, bump: 0.4 },
  base_leather: { tint: 1, roughness: 0.5, map_: "leather", normal_: "leather", tiles: 2.6, bump: 0.8, clearcoat: 0.12, clearcoatRoughness: 0.45 },
  base_metal: { tint: 1, metalness: 0.7, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.25 },
  base_kraft: { tint: 1, roughness: 0.86, map_: "kraft", normal_: "paper", tiles: 1.6, bump: 0.3, side: THREE.DoubleSide },
  base_speckle: { tint: 1, roughness: 0.52, map_: "speckle", normal_: "powder", tiles: 1.4, bump: 0.5, clearcoat: 0.15, clearcoatRoughness: 0.5 },
  base_pique: { tint: 1, ...cloth, map_: "pique", normal_: "pique", tiles: 1.5, bump: 0.8 },
  thread_tone: { tint: 1, lift: 0.16, roughness: 0.75 },
  patch: { tint: 0.8, ...cloth, map_: "twill", normal_: "twill", tiles: 4, bump: 0.7 },
  lid: { tint: 0.92, metalness: 0.85, roughness: 0.36, normal_: "brushed", tiles: 1.2, bump: 0.8 },
  thread_dark: { color: 0x1d2433, roughness: 0.75 },
  lining: { color: 0x26262a, ...cloth },
  walnut: { map_: "walnut", normal_: "walnut", tiles: 0.8, bump: 0.8, roughness: 0.52, clearcoat: 0.15, clearcoatRoughness: 0.45 },
  maple: { map_: "maple", normal_: "maple", tiles: 0.8, bump: 0.6, roughness: 0.55, clearcoat: 0.12, clearcoatRoughness: 0.45 },
  recycled: { map_: "recycled", normal_: "recycled", tiles: 0.75, bump: 0.8, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.18, side: THREE.DoubleSide },
  label: { color: 0xf1ebdd, ...cloth, map_: "canvas", normal_: "canvas", tiles: 5, bump: 0.6 },
  pages: { color: 0xf4eedf, roughness: 0.95, normal_: "brushed", tiles: 3, bump: 1.6 },
  steel: { color: 0xc9cbce, roughness: 0.2, ...metal },
  steel_brushed: { color: 0xe2e4e7, roughness: 0.36, normal_: "brushed", tiles: 1.6, bump: 0.8, ...metal },
  brass: { color: 0xb08d4f, roughness: 0.32, ...metal },
  gold: { color: 0xc9a14a, roughness: 0.28, ...metal },
  plaque: { tint: 1, metalness: 0.25, roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.25 },
  dark: { color: 0x17171a, roughness: 0.35 },
  groove: { color: 0x1c130d, roughness: 1 },
  tape: { color: 0x1d2433, ...cloth, map_: "twill", normal_: "twill", tiles: 6 },
  cord: { color: 0x1d2433, roughness: 0.9, normal_: "twill", tiles: 8, bump: 1.2 },
  elastic: { color: 0x1a1a1c, ...cloth, normal_: "webbing", tiles: 8 },
  satin: { color: 0xb8975a, roughness: 0.42, sheen: 1, sheenRoughness: 0.25, side: THREE.DoubleSide },
  bamboo: { color: 0xf2dcb8, map_: "bamboo", normal_: "bamboo", tiles: 1, bump: 0.6, roughness: 0.5, clearcoat: 0.15, clearcoatRoughness: 0.4 },
  cork: { map_: "cork", normal_: "cork", tiles: 1.6, bump: 0.9, roughness: 0.92 },
  kraft: { color: 0xc6a27a, roughness: 0.86, map_: "kraft", normal_: "paper", tiles: 1.6, bump: 0.3, side: THREE.DoubleSide },
  soap: { map_: "soap", normal_: "soap", tiles: 0.8, bump: 0.8, roughness: 0.46, sheen: 0.4, sheenRoughness: 0.5, sheenColor: 0xfff4e0 },
  bark: { map_: "bark", normal_: "bark", tiles: 1.8, bump: 1.4, roughness: 1, side: THREE.DoubleSide },
  endgrain: { map_: "endgrain", normal_: "endgrain", tiles: 1, bump: 0.5, roughness: 0.62 },
  herb: { color: 0x7d8458, roughness: 0.95, side: THREE.DoubleSide },
  petal: { color: 0xd9a08c, roughness: 0.9, side: THREE.DoubleSide },
  reed: { color: 0xd9bd8c, roughness: 0.85 },
  twine: { color: 0xc2a578, roughness: 0.95, normal_: "twill", tiles: 10, bump: 1.4 },
  wax: { color: 0xf6ecd8, roughness: 0.42, sheen: 0.5, sheenRoughness: 0.5, sheenColor: 0xfff4e0 },
  label_paper: { color: 0xf3ecdc, roughness: 0.85, normal_: "paper", tiles: 3, bump: 0.3 },
  mirror: { color: 0xc3ced3, roughness: 0.06, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.02 },
  oil: { color: 0x7a3a10, roughness: 0.1 },
  amber: { color: 0x6b2c0c, roughness: 0.04, transparent: true, opacity: 0.72, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false },
  ivory: { color: 0xf3ead8, roughness: 0.4 },
  // Alpha blending, not transmission: the page behind the canvas has to show through.
  clear: { color: 0xeef5f4, roughness: 0.03, transparent: true, opacity: 0.3, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false },
  crystal: { color: 0xe3eeef, roughness: 0.02, transparent: true, opacity: 0.5, clearcoat: 1, clearcoatRoughness: 0.01, envMapIntensity: 1.3, depthWrite: false, side: THREE.DoubleSide },
  clear_edge: { color: 0xd5e6e3, roughness: 0.06, transparent: true, opacity: 0.72, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide },
  frost: { color: 0xf0f4f4, roughness: 0.35, transparent: true, opacity: 0.55, clearcoat: 0.5, depthWrite: false, side: THREE.DoubleSide },
};

/** What a laser reveals under the surface. Everything else gets a darker tone of the product colour. */
const LASER: Record<string, { color: number; metalness: number; roughness: number }> = {
  tumbler: { color: 0xd3d4d6, metalness: 1, roughness: 0.34 },
  coaster: { color: 0x1f0f07, metalness: 0, roughness: 0.95 },
  clicker: { color: 0x4a2410, metalness: 0, roughness: 0.95 },
  board: { color: 0x4a2410, metalness: 0, roughness: 0.95 },
  mirror: { color: 0x4a2410, metalness: 0, roughness: 0.95 },
  stand: { color: 0x4a2410, metalness: 0, roughness: 0.95 },
  bottle: { color: 0xd3d4d6, metalness: 1, roughness: 0.34 },
  keychain: { color: 0xf6f8f8, metalness: 0, roughness: 0.9 },
  crystal: { color: 0xffffff, metalness: 0, roughness: 0.95 },
  usb: { color: 0x1f0f07, metalness: 0, roughness: 0.95 },
  woodtag: { color: 0x4a2410, metalness: 0, roughness: 0.95 },
  stamp: { color: 0x4a2410, metalness: 0, roughness: 0.95 },
  slice: { color: 0x4a2410, metalness: 0, roughness: 0.95 },
  pin: { color: 0x4a2410, metalness: 0, roughness: 0.95 },
  pen: { color: 0xd3d4d6, metalness: 1, roughness: 0.34 },
};

type Pose = { yaw: number; pitch: number; hover?: number; fit?: number };
const HERO: Pose = { yaw: -0.52, pitch: 0.2 };
const POSES: Record<string, Pose> = {
  tumbler: { yaw: -0.35, pitch: 0.16 },
  mug: { yaw: -0.42, pitch: 0.3 },
  coaster: { yaw: -0.42, pitch: 0.16 },
  tote: { yaw: -0.36, pitch: 0.08, fit: 1.06 },
  tee: { yaw: -0.3, pitch: 0.06, hover: 5 },
  hardbox: { yaw: -0.55, pitch: 0.3 },
  lanyard: { yaw: -0.38, pitch: 0.08, hover: 2 },
  card: { yaw: -0.45, pitch: 0.24 },
  clicker: { yaw: -0.6, pitch: 0.42 },
  cap: { yaw: -0.6, pitch: 0.26, fit: 1.2 },
  keychain: { yaw: -0.42, pitch: 0.12, hover: 1.2 },
  neckpillow: { yaw: -0.36, pitch: 0.12, hover: 1.5 },
  elephant: { yaw: -0.34, pitch: 0.16 },
  bottle: { yaw: -0.35, pitch: 0.14 },
  candle: { yaw: -0.2, pitch: 0.34 },
  diffuser: { yaw: -0.3, pitch: 0.12 },
  serut: { yaw: -0.34, pitch: 0.12 },
  towel: { yaw: -0.5, pitch: 0.26 },
  sajadah: { yaw: -0.5, pitch: 0.2 },
  board: { yaw: -0.42, pitch: 0.12 },
  wallet: { yaw: -0.4, pitch: 0.18 },
  fan: { yaw: -0.3, pitch: 0.12, hover: 2 },
  mirror: { yaw: -0.3, pitch: 0.14 },
  stand: { yaw: -0.55, pitch: 0.24 },
  vanity: { yaw: -0.45, pitch: 0.24 },
  pen: { yaw: -0.4, pitch: 0.55 },
  usb: { yaw: -0.45, pitch: 0.4 },
  strap: { yaw: -0.35, pitch: 0.42 },
  woodtag: { yaw: -0.42, pitch: 0.12, hover: 1.2 },
  greeting: { yaw: -0.38, pitch: 0.2 },
  jar: { yaw: -0.3, pitch: 0.2 },
  cup: { yaw: -0.35, pitch: 0.24 },
  coffeebag: { yaw: -0.42, pitch: 0.12 },
  soap: { yaw: -0.5, pitch: 0.3 },
  stamp: { yaw: -0.62, pitch: 0.3 },
  slice: { yaw: -0.45, pitch: 0.2 },
  mailer: { yaw: -0.55, pitch: 0.28 },
  crystal: { yaw: -0.5, pitch: 0.3 },
  deskpad: { yaw: -0.35, pitch: 0.24 },
  idholder: { yaw: -0.38, pitch: 0.08, hover: 1.5 },
  napkin: { yaw: -0.48, pitch: 0.22 },
  polo: { yaw: -0.32, pitch: 0.12 },
  pin: { yaw: -0.4, pitch: 0.2 },
  hangtag: { yaw: -0.4, pitch: 0.12 },
};

const FOV = 24;
const ART_MAX = 1536;

/** Softboxes in a warm grey room: reflections do most of the work of making products look real. */
function studio(): THREE.Scene {
  const room = new THREE.Scene();
  const wall = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: "varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: "varying float h; void main(){ gl_FragColor = vec4(mix(vec3(.30,.285,.265), vec3(.62,.62,.63), smoothstep(-.5,.8,h)),1.); }",
  }));
  room.add(wall);
  const box = (w: number, h: number, power: number, x: number, y: number, z: number, tone = 0xffffff) => {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tone).multiplyScalar(power), side: THREE.DoubleSide }));
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    room.add(panel);
  };
  box(12, 9, 5.5, 0, 13, 3);
  box(4, 13, 7, -13, 4, 6, 0xfff6ea);
  box(2.4, 13, 5, 13, 3, 3, 0xeef4ff);
  box(9, 3, 1.6, 3, 1, 15);
  box(3, 10, 3, -7, 3, -13);
  box(6, 14, 0.02, 9.5, 2, 11); // dark flag: gives glossy edges something to contrast with
  return room;
}

const CONTACT = 256;
/** Soft shadow under the object, from its depth seen from below. */
function contactShadow(renderer: THREE.WebGLRenderer, scene: THREE.Scene, model: THREE.Object3D, size: number, reach: number) {
  const target = () => new THREE.WebGLRenderTarget(CONTACT, CONTACT, { type: THREE.HalfFloatType });
  const a = target();
  const b = target();
  const cam = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0, reach);
  cam.position.set(0, 0, 0);
  cam.up.set(0, 0, 1);
  cam.lookAt(0, 1, 0);
  const depth = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: "varying float d; void main(){ vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); d = p.z*.5+.5; gl_Position = p; }",
    fragmentShader: "varying float d; void main(){ gl_FragColor = vec4(0.,0.,0., pow(1.-clamp(d,0.,1.), 2.2)); }",
  });
  const blur = new THREE.ShaderMaterial({
    depthTest: false,
    uniforms: { map: { value: null }, dir: { value: new THREE.Vector2() } },
    vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy,0.,1.); }",
    fragmentShader: "varying vec2 u; uniform sampler2D map; uniform vec2 dir; void main(){ float s=0.,w=0.; for(int i=-12;i<=12;i++){ float g=exp(-float(i*i)/60.); s+=g*texture2D(map,u+dir*float(i)).a; w+=g; } gl_FragColor=vec4(0.,0.,0.,s/w); }",
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur);
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene().add(quad);
  const { environment, overrideMaterial } = scene;
  const holder = model.parent;
  const stage = new THREE.Scene();
  stage.overrideMaterial = depth;
  stage.add(model);
  const alpha = renderer.getClearAlpha();
  const shadows = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;
  renderer.setClearAlpha(0);
  renderer.setRenderTarget(a);
  renderer.clear();
  renderer.render(stage, cam);
  for (const px of [2.2, 1.0]) {
    for (const [from, to, x, y] of [[a, b, px, 0], [b, a, 0, px]] as const) {
      blur.uniforms.map!.value = from.texture;
      blur.uniforms.dir!.value.set(x / CONTACT, y / CONTACT);
      renderer.setRenderTarget(to);
      renderer.clear();
      renderer.render(quadScene, cam);
    }
  }
  renderer.setRenderTarget(null);
  renderer.setClearAlpha(alpha);
  renderer.shadowMap.enabled = shadows;
  holder?.add(model);
  Object.assign(scene, { environment, overrideMaterial });
  b.dispose();
  depth.dispose();
  blur.dispose();
  quad.geometry.dispose();
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: a.texture, color: 0x1a140c, transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false }));
  plane.rotation.x = Math.PI / 2;
  plane.scale.y = 1;
  plane.material.side = THREE.DoubleSide;
  plane.renderOrder = -1;
  return { plane, dispose: () => (a.dispose(), plane.geometry.dispose(), plane.material.dispose()) };
}

/** Client only. Throws when WebGL is unavailable, so the caller can show the thumbnail instead. */
export function createViewer(canvas: HTMLCanvasElement): Viewer {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.LinearToneMapping; // filmic curves shift brand colours
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 1000);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = studio();
  const env = pmrem.fromScene(room, 0.015);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.62;
  room.traverse((o) => o instanceof THREE.Mesh && (o.geometry.dispose(), (o.material as THREE.Material).dispose()));
  pmrem.dispose();

  const key = new THREE.DirectionalLight(0xfff4e6, 2.1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5;
  key.shadow.normalBias = 0.05;
  key.shadow.bias = -0.0008;
  const rim = new THREE.DirectionalLight(0xe8f0ff, 0.7);
  scene.add(key, key.target, rim, rim.target);

  const pivot = new THREE.Group();
  scene.add(pivot);

  const textures = new Map<string, THREE.Texture>();
  const pending = new Set<Promise<void>>();
  const loader = new GLTFLoader();
  const images = new THREE.TextureLoader();
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  let disposed = false;
  let current = "";
  let ticket = 0;
  let color = new THREE.Color("#EFECE6");
  let art: { canvas: HTMLCanvasElement | null; technique: Technique } = { canvas: null, technique: "UV_PRINT" };
  let model: { root: THREE.Object3D; looks: Map<string, THREE.MeshPhysicalMaterial>; print: THREE.Mesh; shadow: { plane: THREE.Mesh; dispose(): void } } | null = null;
  let size = new THREE.Vector3(1, 1, 1);
  const focus = new THREE.Vector3();
  let view: "front" | "hero" | "close" = "hero";
  let spin = false;

  const now = { yaw: 0, pitch: 0, zoom: 1, fx: 0, fy: 0 };
  const goal = { ...now };

  // Print layer: one colour canvas and one relief canvas, reused while the customer types.
  const ink = document.createElement("canvas");
  const relief = document.createElement("canvas");
  let inkMap: THREE.CanvasTexture | null = null;
  let reliefMap: THREE.CanvasTexture | null = null;
  const printMaterial = new THREE.MeshPhysicalMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

  function texture(name: string, srgb: boolean, tiles: number) {
    const id = `${name}@${tiles}`;
    let t = textures.get(id);
    if (!t) {
      // A texture that fails to load leaves a plain material; it must not block the studio.
      const wait = new Promise<void>((done) => (t = images.load(`/textures/${name}.jpg`, () => done(), undefined, () => done()))).then(() => {
        pending.delete(wait);
        wake();
      });
      pending.add(wait);
      t = t!;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.setScalar(tiles);
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      textures.set(id, t);
    }
    return t;
  }

  function build(name: string) {
    const { tint, lift, map_, normal_, tiles = 1, bump = 1, ...rest } = LOOKS[name] ?? { roughness: 0.6 };
    const m = new THREE.MeshPhysicalMaterial({ ...rest, vertexColors: true });
    m.name = name;
    // Fabric albedo is a light grey weave: linear data keeps the tint accurate.
    if (map_) m.map = texture(map_, ["walnut", "maple", "recycled", "cork", "soap", "bark", "endgrain"].includes(map_), tiles);
    if (normal_) {
      m.normalMap = texture(`${normal_}_n`, false, tiles);
      m.normalScale.setScalar(bump);
    }
    return m;
  }

  function paint() {
    if (!model) return;
    for (const [name, m] of model.looks) {
      const { tint, lift = 0 } = LOOKS[name] ?? {};
      if (!tint) continue;
      m.color.copy(color).multiplyScalar(tint).lerp(new THREE.Color(1, 1, 1), lift);
      // Sheen on a dark cloth reads as dust; follow the cloth colour instead.
      if (m.sheen) m.sheenColor.copy(color).lerp(new THREE.Color(1, 1, 1), name === "base_plush" ? 0.3 : 0.05);
    }
    drawPrint();
  }

  function drawPrint() {
    if (!model) return;
    const { canvas: source, technique } = art;
    model.print.visible = !!source && source.width > 0;
    if (!source || !source.width) return wake();
    const k = Math.min(1, ART_MAX / Math.max(source.width, source.height));
    const w = Math.max(1, Math.round(source.width * k));
    const h = Math.max(1, Math.round(source.height * k));
    if (ink.width !== w || ink.height !== h || !inkMap || !reliefMap) {
      ink.width = relief.width = w;
      ink.height = relief.height = h;
      inkMap?.dispose();
      reliefMap?.dispose();
      inkMap = new THREE.CanvasTexture(ink);
      reliefMap = new THREE.CanvasTexture(relief);
      inkMap.colorSpace = THREE.SRGBColorSpace;
      for (const t of [inkMap, reliefMap]) {
        t.flipY = false; // glTF UV origin
        t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      }
    }
    const c = ink.getContext("2d")!;
    const r = relief.getContext("2d")!;
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, w, h);
    c.drawImage(source, 0, 0, w, h);

    const m = printMaterial;
    m.setValues({ color: 0xffffff, metalness: 0, roughness: 0.6, clearcoat: 0, clearcoatRoughness: 0.2, opacity: 1, bumpScale: 0, sheen: 0 });
    let flat: THREE.Color | null = null;
    let raised = false;
    if (technique === "LASER_ENGRAVE") {
      const l = LASER[current];
      flat = l ? new THREE.Color(l.color) : color.clone().multiplyScalar(color.r + color.g + color.b > 0.35 ? 0.42 : 1).lerp(new THREE.Color(1, 1, 1), color.r + color.g + color.b > 0.35 ? 0 : 0.18);
      m.setValues({ metalness: l?.metalness ?? 0, roughness: l?.roughness ?? 0.8, opacity: l && !l.metalness ? 0.86 : 1, bumpScale: -1.2 });
      raised = true;
    } else if (technique === "EMBOSS") {
      flat = color.clone().multiplyScalar(0.86);
      m.setValues({ roughness: 0.42, bumpScale: 5, clearcoat: 0.2 });
      raised = true;
    } else if (technique === "EMBROIDERY") {
      m.setValues({ roughness: 0.55, bumpScale: 4, sheen: 0.4, sheenRoughness: 0.35 });
      raised = true;
    } else if (technique === "3D_PRINT") {
      m.setValues({ roughness: 0.5, bumpScale: 5 });
      raised = true;
    } else if (technique === "UV_PRINT") {
      m.setValues({ roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.16 });
    } else {
      m.setValues({ roughness: 0.82 });
    }
    if (flat) {
      c.globalCompositeOperation = "source-in";
      c.fillStyle = `#${flat.getHexString()}`;
      c.fillRect(0, 0, w, h);
    }
    if (raised) {
      r.globalCompositeOperation = "source-over";
      r.filter = "none";
      r.clearRect(0, 0, w, h);
      r.filter = `blur(${Math.max(1, w / 700)}px)`; // rounds the edges; browsers without it get a crisp step
      r.drawImage(ink, 0, 0);
      r.filter = "none";
      r.globalCompositeOperation = "source-in";
      r.fillStyle = "#fff";
      r.fillRect(0, 0, w, h);
      if (technique === "EMBROIDERY" || technique === "3D_PRINT") {
        const lines = rows(technique === "EMBROIDERY" ? 7 : 5, technique === "EMBROIDERY");
        r.globalCompositeOperation = "source-atop";
        r.fillStyle = r.createPattern(lines, "repeat")!;
        r.fillRect(0, 0, w, h);
        c.globalCompositeOperation = "source-atop";
        c.globalAlpha = 0.3;
        c.fillStyle = c.createPattern(lines, "repeat")!;
        c.globalCompositeOperation = technique === "EMBROIDERY" ? "multiply" : "source-atop";
        if (technique === "EMBROIDERY") {
          c.fillRect(0, 0, w, h);
          c.globalAlpha = 1;
          c.globalCompositeOperation = "destination-in"; // multiply fills the gaps: cut back to the artwork
          c.drawImage(source, 0, 0, w, h);
        }
        c.globalAlpha = 1;
      }
      r.globalCompositeOperation = "destination-over";
      r.fillStyle = "#000";
      r.fillRect(0, 0, w, h);
      reliefMap.needsUpdate = true;
    }
    inkMap.needsUpdate = true;
    const bumpWas = m.bumpMap;
    const mapWas = m.map;
    m.map = inkMap;
    m.bumpMap = raised ? reliefMap : null;
    if (bumpWas !== m.bumpMap || mapWas !== m.map) m.needsUpdate = true;
    wake();
  }

  function aim(reset: boolean) {
    const hero = POSES[current] ?? HERO;
    goal.fx = goal.fy = 0;
    goal.zoom = 1;
    if (view === "hero") Object.assign(goal, { yaw: hero.yaw, pitch: hero.pitch });
    else Object.assign(goal, { yaw: 0, pitch: 0.03 });
    if (view === "close") Object.assign(goal, { zoom: closeZoom(), fx: focus.x, fy: focus.y });
    // Take the short way round after auto-rotate.
    now.yaw = THREE.MathUtils.euclideanModulo(now.yaw - goal.yaw + Math.PI, Math.PI * 2) - Math.PI + goal.yaw;
    if (reset || calm.matches) Object.assign(now, goal);
    wake();
  }

  function closeZoom() {
    const box = model!.print.geometry.boundingBox!;
    const reach = Math.max((box.max.x - box.min.x) / size.x, (box.max.y - box.min.y) / size.y);
    return THREE.MathUtils.clamp(0.92 / reach, 1.25, 3);
  }

  function place() {
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const { yaw, pitch, fit = 1 } = POSES[current] ?? HERO;
    const wide = (size.x * Math.cos(yaw) + size.z * Math.abs(Math.sin(yaw))) / 2;
    const tall = (size.y * Math.cos(pitch) + size.z * Math.sin(pitch)) / 2;
    const d = ((Math.max(tall, wide / camera.aspect) / half) * 1.14 + size.z / 2) / now.zoom / fit;
    pivot.rotation.y = -now.yaw;
    camera.position.set(now.fx, now.fy + Math.sin(now.pitch) * d, Math.cos(now.pitch) * d);
    camera.lookAt(now.fx, now.fy, 0);
  }

  let frame = 0;
  let last = 0;
  let visible = true;
  function wake() {
    if (!disposed && visible && !document.hidden) frame ||= requestAnimationFrame(tick);
  }
  function tick(time: number) {
    const dt = last ? Math.min(0.1, (time - last) / 1000) : 1 / 60;
    last = time;
    const turning = spin && !calm.matches && !dragging && !!model;
    if (turning) goal.yaw -= dt * 0.45;
    let moving = turning;
    for (const k of Object.keys(now) as (keyof typeof now)[]) {
      const next = THREE.MathUtils.damp(now[k], goal[k], 7, dt);
      if (Math.abs(goal[k] - next) > 0.0004) moving = true;
      now[k] = Math.abs(goal[k] - next) > 0.0004 ? next : goal[k];
    }
    render();
    frame = moving && visible && !document.hidden ? requestAnimationFrame(tick) : 0;
    if (!frame) last = 0;
  }
  function render() {
    place();
    renderer.render(scene, camera);
  }

  const turn = (yaw: number, pitch: number) => {
    goal.yaw += yaw;
    goal.pitch = THREE.MathUtils.clamp(goal.pitch + pitch, -0.15, 1.1);
    wake();
  };
  let dragging: { id: number; x: number; y: number } | null = null;
  const down = (e: PointerEvent) => {
    if (e.button) return;
    dragging = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
  };
  const drag = (e: PointerEvent) => {
    if (dragging?.id !== e.pointerId) return;
    turn(-(e.clientX - dragging.x) * 0.009, (e.clientY - dragging.y) * 0.006);
    Object.assign(dragging, { x: e.clientX, y: e.clientY });
  };
  const up = () => {
    dragging = null;
    canvas.style.cursor = "grab";
    wake();
  };
  const arrows: Record<string, [number, number]> = { ArrowLeft: [0.2, 0], ArrowRight: [-0.2, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] };
  const press = (e: KeyboardEvent) => {
    const step = arrows[e.key];
    if (!step) return;
    e.preventDefault();
    turn(...step);
  };
  const listeners = new AbortController();
  const on = { signal: listeners.signal };
  canvas.addEventListener("pointerdown", down, on);
  canvas.addEventListener("pointermove", drag, on);
  canvas.addEventListener("pointerup", up, on);
  canvas.addEventListener("pointercancel", up, on);
  canvas.addEventListener("keydown", press, on);
  document.addEventListener("visibilitychange", wake, on);
  if (canvas.tabIndex < 0) canvas.tabIndex = 0;
  canvas.style.touchAction = "pan-y"; // a vertical swipe still scrolls the page
  canvas.style.cursor = "grab";

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (model) render(); // resizing clears the canvas; draw at once to avoid a blank flash
  };
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const sight = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true;
    wake();
  });
  sight.observe(canvas);

  function unload() {
    if (!model) return;
    pivot.clear();
    model.root.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    model.looks.forEach((m) => m.dispose());
    model.shadow.dispose();
    model = null;
  }

  return {
    async load(id) {
      const mine = ++ticket;
      const gltf = await loader.loadAsync(`/models/${encodeURIComponent(id)}.glb`);
      const looks = new Map<string, THREE.MeshPhysicalMaterial>();
      let print: THREE.Mesh | undefined;
      gltf.scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const name = (o.material as THREE.Material).name;
        (o.material as THREE.Material).dispose();
        if (name === "print") {
          o.material = printMaterial;
          o.renderOrder = 1;
          o.receiveShadow = true;
          print = o;
          return;
        }
        if (!looks.has(name)) looks.set(name, build(name));
        o.material = looks.get(name)!;
        o.castShadow = !/clear|frost|crystal/.test(name);
        o.receiveShadow = true;
      });
      if (!print) throw new Error(`Model ${id} has no print area`);
      // A newer load, or dispose, won the race.
      if (disposed || mine !== ticket) {
        gltf.scene.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
        looks.forEach((m) => m.dispose());
        return;
      }
      unload();
      current = id;
      const box = new THREE.Box3().setFromObject(gltf.scene);
      box.getSize(size);
      const mid = box.getCenter(new THREE.Vector3());
      gltf.scene.position.sub(mid);
      gltf.scene.updateMatrixWorld(true);
      print.geometry.computeBoundingBox();
      print.geometry.boundingBox!.getCenter(focus).applyMatrix4(print.matrixWorld);
      const holder = new THREE.Group();
      holder.add(gltf.scene);
      pivot.add(holder);

      const hover = POSES[id]?.hover ?? 0;
      const span = Math.max(size.x, size.z) * 2;
      const reach = Math.max(size.y * 0.35, 1) + hover;
      holder.position.y = size.y / 2 + hover;
      pivot.updateMatrixWorld(true);
      const shadow = contactShadow(renderer, scene, holder, span, reach);
      holder.position.y = 0;
      shadow.plane.position.y = -size.y / 2 - hover - 0.01;
      pivot.add(shadow.plane);

      const r = size.length() / 2;
      key.position.set(-r * 1.1, r * 1.7, r * 1.9);
      rim.position.set(r * 1.5, r, -r * 1.4);
      Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 5 });
      key.shadow.camera.updateProjectionMatrix();
      camera.near = r * 0.05;
      camera.far = r * 40;
      camera.updateProjectionMatrix();

      model = { root: gltf.scene, looks, print, shadow };
      paint();
      aim(true);
      // Resolve once the textures are in, so the first picture is complete.
      await Promise.all(pending);
      if (!disposed && mine === ticket) wake();
    },
    setColor(hex) {
      color = new THREE.Color(hex);
      paint();
    },
    setArtwork(source, technique) {
      art = { canvas: source, technique };
      drawPrint();
    },
    setView(v) {
      view = v;
      if (model) aim(false);
    },
    setAutoRotate(value) {
      spin = value;
      wake();
    },
    snapshot() {
      Object.assign(now, goal);
      render();
      return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Snapshot failed"))), "image/png"));
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      listeners.abort();
      sizes.disconnect();
      sight.disconnect();
      unload();
      textures.forEach((t) => t.dispose());
      inkMap?.dispose();
      reliefMap?.dispose();
      printMaterial.dispose();
      env.dispose();
      key.shadow.dispose();
      renderer.dispose();
    },
  };
}

/** Tileable line pattern: diagonal satin stitches, or horizontal print layers. */
function rows(period: number, diagonal: boolean) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = period;
  const g = tile.getContext("2d")!;
  const data = g.createImageData(period, period);
  for (let y = 0; y < period; y++)
    for (let x = 0; x < period; x++) {
      const v = 110 + 145 * Math.sin((Math.PI * (((diagonal ? x + y : y) % period) + 0.5)) / period);
      data.data.set([v, v, v, 255], (y * period + x) * 4);
    }
  g.putImageData(data, 0, 0);
  return tile;
}
