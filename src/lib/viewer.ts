import * as THREE from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { asset } from "./types.ts";

export type Technique = "UV_PRINT" | "DTF" | "LASER_ENGRAVE" | "EMBOSS" | "EMBROIDERY" | "3D_PRINT";

/** One object in a composed scene. Without art it is a prop, such as the gift box. Units are centimetres, y is up. */
export type ScenePart = {
  id: string; file?: string | null; color: string; art?: { canvas: HTMLCanvasElement; technique: Technique };
  at?: [number, number, number]; turn?: [number, number, number];
  /** Longest side in cm: uploaded models come in any unit. */ size?: number;
};

export interface Viewer {
  /** file: an uploaded GLB that replaces the built-in model of this product. */
  load(key: string, file?: string | null): Promise<void>;
  /** Shows several models together. A product that fails to load is left out; the first part is required. `cleared`: keep the old scene until this settles. */
  compose(parts: ScenePart[], cleared?: Promise<void>): Promise<void>;
  /** Zooms in on one part of a composed scene, or null for the whole scene. */
  focusPart(id: string | null): void;
  setColor(hex: string): void;
  setArtwork(art: HTMLCanvasElement | null, technique: Technique): void;
  setView(v: "front" | "hero" | "close"): void;
  setAutoRotate(on: boolean): void;
  snapshot(): Promise<Blob>;
  dispose(): void;
}

type Look = THREE.MeshPhysicalMaterialParameters & {
  /** Share of the product colour; a second value mixes towards white. */
  tint?: number;
  lift?: number;
  /** Texture names in /textures, with tiles per 10 cm. */
  map_?: string;
  normal_?: string;
  tiles?: number;
  bump?: number;
  /** Clear material: how opaque it is where it is seen edge-on; `opacity` is the value seen straight through. */
  edge?: number;
  /** Glass block shows the studio through it; a mirror shows it on its face. */
  optics?: "refract" | "reflect";
  /** false = even gloss, without handling marks. */
  worn?: boolean;
};

const cloth = { roughness: 0.92, sheen: 0.35, sheenRoughness: 0.6, sheenColor: 0xffffff, side: THREE.DoubleSide } as const;
const metal = { metalness: 1, envMapIntensity: 1.15 } as const;

/** Look of every material name used in public/models. */
const LOOKS: Record<string, Look> = {
  base_powder: { tint: 1, roughness: 0.58, normal_: "powder", tiles: 2.6, bump: 1.3, clearcoat: 0.08, clearcoatRoughness: 0.55 },
  base_ceramic: { tint: 1, roughness: 0.34, normal_: "wavy", tiles: 1.1, bump: 0.35, clearcoat: 1, clearcoatRoughness: 0.09 },
  base_plastic: { tint: 1, roughness: 0.52, normal_: "powder", tiles: 3.5, bump: 0.35, clearcoat: 0.2, clearcoatRoughness: 0.4 },
  base_resin: { tint: 1, roughness: 0.5, normal_: "wavy", tiles: 2.4, bump: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.32 },
  base_paper: { tint: 1, roughness: 0.72, normal_: "paper", tiles: 2.4, bump: 0.35 },
  base_paper_inner: { tint: 0.86, roughness: 0.8, normal_: "paper", tiles: 2.4, bump: 0.35 },
  base_linen: { tint: 1, roughness: 0.82, map_: "canvas", normal_: "canvas", tiles: 3, bump: 1 },
  base_canvas: { tint: 1, ...cloth, map_: "canvas", normal_: "canvas", tiles: 2.4, bump: 1 },
  base_webbing: { tint: 0.97, ...cloth, map_: "webbing", normal_: "webbing", tiles: 4, bump: 0.9 },
  base_jersey: { tint: 1, ...cloth, map_: "jersey", normal_: "jersey", tiles: 2.6, bump: 1.1 },
  base_rib: { tint: 0.96, ...cloth, map_: "jersey", normal_: "jersey", tiles: 1.6, bump: 1.3 },
  base_twill: { tint: 1, ...cloth, map_: "twill", normal_: "twill", tiles: 2.6, bump: 1.5 },
  base_plush: { tint: 1, roughness: 1, sheen: 1, sheenRoughness: 0.38, sheenColor: 0xffffff, map_: "plush", normal_: "plush", tiles: 1.5, bump: 1 },
  base_waffle: { tint: 1, ...cloth, map_: "waffle", normal_: "waffle", tiles: 1.5, bump: 1.2 },
  base_leaf: { tint: 1, ...cloth, map_: "canvas", normal_: "canvas", tiles: 6, bump: 0.4 },
  base_leather: { tint: 1, roughness: 0.5, map_: "leather", normal_: "leather", tiles: 2.6, bump: 1.2, clearcoat: 0.12, clearcoatRoughness: 0.45 },
  base_edge: { tint: 0.62, roughness: 0.42, normal_: "wavy", tiles: 3, bump: 0.3, clearcoat: 0.25, clearcoatRoughness: 0.4 }, // painted leather edge
  base_metal: { tint: 1, metalness: 0.7, roughness: 0.4, normal_: "powder", tiles: 4, bump: 0.25, clearcoat: 0.4, clearcoatRoughness: 0.3 },
  base_kraft: { tint: 1, roughness: 0.86, map_: "kraft", normal_: "paper", tiles: 1.6, bump: 0.3, side: THREE.DoubleSide },
  base_speckle: { tint: 1, roughness: 0.52, map_: "speckle", normal_: "powder", tiles: 1.4, bump: 0.5, clearcoat: 0.15, clearcoatRoughness: 0.5 },
  base_pique: { tint: 1, ...cloth, map_: "pique", normal_: "pique", tiles: 1.5, bump: 1.1 },
  thread_tone: { tint: 1, lift: 0.16, roughness: 0.75 },
  patch: { tint: 0.8, ...cloth, map_: "twill", normal_: "twill", tiles: 4, bump: 0.7 },
  lid: { tint: 0.92, metalness: 0.85, roughness: 0.36, normal_: "brushed", tiles: 1.2, bump: 0.8 },
  thread_dark: { color: 0x1d2433, roughness: 0.75 },
  lining: { color: 0x26262a, ...cloth },
  walnut: { map_: "walnut", normal_: "walnut", tiles: 0.8, bump: 1, roughness: 0.6, clearcoat: 0.1, clearcoatRoughness: 0.5 },
  maple: { map_: "maple", normal_: "maple", tiles: 0.8, bump: 0.9, roughness: 0.62, clearcoat: 0.08, clearcoatRoughness: 0.5 },
  teak: { map_: "teak", normal_: "teak", tiles: 0.6, bump: 0.8, roughness: 0.6, clearcoat: 0.1, clearcoatRoughness: 0.5 },
  mdf: { map_: "mdf", normal_: "mdf", tiles: 1.6, bump: 0.5, roughness: 0.82 },
  mdf_edge: { color: 0x6b4527, map_: "mdf", tiles: 3, roughness: 0.95 }, // scorched by the laser
  photos: { map_: "photos", roughness: 0.32, clearcoat: 0.35, clearcoatRoughness: 0.15 },
  recycled: { map_: "recycled", normal_: "recycled", tiles: 0.75, bump: 0.8, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.18, side: THREE.DoubleSide },
  label: { color: 0xf1ebdd, ...cloth, map_: "canvas", normal_: "canvas", tiles: 5, bump: 0.6 },
  pages: { color: 0xf4eedf, roughness: 0.95, normal_: "brushed", tiles: 3, bump: 1.6 },
  steel: { color: 0xc9cbce, roughness: 0.24, normal_: "wavy", tiles: 3, bump: 0.4, ...metal },
  steel_brushed: { color: 0xe2e4e7, roughness: 0.36, normal_: "brushed", tiles: 1.6, bump: 0.8, ...metal },
  brass: { color: 0xb8935a, roughness: 0.36, normal_: "wavy", tiles: 3, bump: 0.5, ...metal },
  gold: { color: 0xc9a14a, roughness: 0.28, ...metal },
  plaque: { tint: 1, metalness: 0.25, roughness: 0.45, normal_: "brushed", tiles: 2, bump: 0.35, clearcoat: 0.3, clearcoatRoughness: 0.3 },
  dark: { color: 0x17171a, roughness: 0.42, normal_: "powder", tiles: 4, bump: 0.3 },
  groove: { color: 0x1c130d, roughness: 1 },
  tape: { color: 0x1d2433, ...cloth, map_: "twill", normal_: "twill", tiles: 6 },
  cord: { color: 0x1d2433, roughness: 0.9, normal_: "twill", tiles: 8, bump: 1.2 },
  elastic: { color: 0x1a1a1c, ...cloth, normal_: "webbing", tiles: 8 },
  satin_blush: { color: 0xd8b3a2, roughness: 0.4, sheen: 1, sheenRoughness: 0.22, sheenColor: 0xffeee6, side: THREE.DoubleSide },
  foil: { color: 0xd9b36c, metalness: 0.45, roughness: 0.3, emissive: 0x4a3513 },
  crinkle: { color: 0xf6e6c4, roughness: 0.92, normal_: "paper", tiles: 3, bump: 0.3, side: THREE.DoubleSide },
  leaf: { color: 0x6f8a78, roughness: 0.62, sheen: 0.4, sheenRoughness: 0.5, sheenColor: 0xdfeee6, side: THREE.DoubleSide },
  stem: { color: 0x7c7f58, roughness: 0.8 },
  lavender: { color: 0x6f6795, roughness: 0.9 },
  satin: { color: 0xb8975a, roughness: 0.42, sheen: 1, sheenRoughness: 0.25, side: THREE.DoubleSide },
  bamboo: { color: 0xf6dfba, map_: "bamboo", normal_: "bamboo", tiles: 1, bump: 0.9, roughness: 0.56, clearcoat: 0.1, clearcoatRoughness: 0.45 },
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
  mirror: { color: 0xcdd6da, roughness: 0.04, metalness: 0.35, worn: false, optics: "reflect" },
  oil: { color: 0x8c4a0c, roughness: 0.1 },
  amber: { color: 0x8a4408, roughness: 0.05, normal_: "wavy", tiles: 1.2, bump: 0.35, worn: false, transparent: true, opacity: 0.62, edge: 0.95, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false },
  ivory: { color: 0xf3ead8, roughness: 0.45, normal_: "wavy", tiles: 3 },
  // Alpha blending, not transmission: the page behind the canvas has to show through.
  clear: { color: 0xe6eeec, roughness: 0.04, normal_: "wavy", tiles: 1.2, bump: 0.35, worn: false, transparent: true, opacity: 0.1, edge: 0.75, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false },
  crystal: { color: 0xdfe9ea, roughness: 0.02, worn: false, optics: "refract", transparent: true, opacity: 0.42, edge: 0.85, clearcoat: 1, clearcoatRoughness: 0.01, envMapIntensity: 1.5, depthWrite: false, side: THREE.DoubleSide },
  clear_edge: { color: 0xcfe0dd, roughness: 0.06, worn: false, transparent: true, opacity: 0.45, edge: 0.85, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide },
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
  photoframe: { color: 0x3b1e0e, metalness: 0, roughness: 0.95 },
  tray: { color: 0x2a1409, metalness: 0, roughness: 0.95 },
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
  // Dari kanan, supaya simpul pita tidak menutupi huruf pertama.
  soap: { yaw: 0.4, pitch: 0.3 },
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
  photoframe: { yaw: -0.34, pitch: 0.08, hover: 1.2 },
  tray: { yaw: -0.42, pitch: 0.62 },
};

const SCENE: Pose = { yaw: -0.4, pitch: 0.26, fit: 1.04 };

const FOV = 16.1; // an 85 mm lens on a full-frame camera
const ART_MAX = 1536;

// Colours pass unchanged up to 80% and only highlights roll off, as on a camera. The built-in curves shift brand colours.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace("vec3 CustomToneMapping( vec3 color ) { return color; }", `vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure;
  float peak = max( color.r, max( color.g, color.b ) );
  if ( peak < .8 ) return color;
  float soft = 1. - .04 / ( peak - .6 );
  return mix( color * soft / peak, vec3( soft ), 1. - 1. / ( .15 * ( peak - soft ) + 1. ) );
}`);
/** Glass facets: each one bends light its own way, so it shows another bright or dark part of the studio, a little apart per colour. */
const OPTICS = { refract: `vec3 bent = transformDirectionByInverseViewMatrix( refract( normalize( - vViewPosition ), normal, .66 ), viewMatrix ), seen;
  for ( int i = 0; i < 3; i ++ ) seen[ i ] = .5 + .5 * sin( dot( bent, vec3( 9., 6., 7. ) ) + float( i ) * .22 );
  outgoingLight = outgoingLight * .45 + mix( vec3( .16, .2, .22 ), vec3( 1. ), smoothstep( .1, .8, seen ) ) * .8;`,
  reflect: `vec3 seen = transformDirectionByInverseViewMatrix( reflect( normalize( - vViewPosition ), normal ), viewMatrix );
  outgoingLight = outgoingLight * .4 + mix( vec3( .24, .28, .3 ), vec3( .62, .65, .66 ), smoothstep( .15, .85, .5 + .5 * sin( dot( seen, vec3( 26., 20., 0. ) ) ) ) );` };

/** Softboxes in a warm grey room: reflections do most of the work of making products look real. */
function studio(): THREE.Scene {
  const room = new THREE.Scene();
  const wall = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: "varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: "varying float h; void main(){ gl_FragColor = vec4(mix(vec3(.30,.295,.285), vec3(.42,.42,.425), smoothstep(-.6,.8,h)),1.); }",
  }));
  room.add(wall);
  const box = (w: number, h: number, power: number, x: number, y: number, z: number, tone = 0xffffff) => {
    // Brighter in the middle than at the frame, like the diffuser cloth of a real softbox.
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, uniforms: { tone: { value: new THREE.Color(tone).multiplyScalar(power) } },
      vertexShader: "varying vec2 u; void main(){ u = uv*2.-1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
      fragmentShader: "varying vec2 u; uniform vec3 tone; void main(){ vec2 e = smoothstep(1., .72, abs(u)); gl_FragColor = vec4(tone * (.55 + .45*exp(-dot(u,u)*1.4)), e.x*e.y); }",
    }));
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    room.add(panel);
  };
  box(13, 10, 6, -1, 13, 2);
  box(7, 13, 10, -12, 5, 6, 0xfffaf4);
  box(2, 13, 9, 13, 3, 0, 0xf4f8ff);
  box(15, 9, 1.9, -2, 5, 15);
  box(4, 11, 5, -8, 4, -12);
  box(5, 9, 4, 8, 5, -12, 0xf2f6ff);
  box(6, 14, 0.05, 9.5, 2, 11); // dark flag: gives glossy edges something to contrast with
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

type Part = { id: string; root: THREE.Object3D; looks: Map<string, THREE.MeshPhysicalMaterial>; print?: THREE.Mesh; layer: Layer; /** Surface relief under the print, so ink follows the weave or grain. */ under?: { map: THREE.Texture; bump: number } };
/** Product colour and print: one colour canvas and one relief canvas, reused while the customer types. */
function layer() {
  return {
    color: new THREE.Color("#EFECE6"), art: { canvas: null, technique: "UV_PRINT" } as { canvas: HTMLCanvasElement | null; technique: Technique },
    ink: document.createElement("canvas"), relief: document.createElement("canvas"), inkMap: null as THREE.CanvasTexture | null, reliefMap: null as THREE.CanvasTexture | null,
    material: new THREE.MeshPhysicalMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
}
type Layer = ReturnType<typeof layer>;
const freeLayer = (l: Layer) => { l.inkMap?.dispose(); l.reliefMap?.dispose(); l.material.dispose(); };

/** Client only. Throws when WebGL is unavailable, so the caller can show the thumbnail instead. */
export function createViewer(canvas: HTMLCanvasElement): Viewer {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 1000);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = studio();
  const env = pmrem.fromScene(room, 0.015);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.66;
  room.traverse((o) => o instanceof THREE.Mesh && (o.geometry.dispose(), (o.material as THREE.Material).dispose()));
  pmrem.dispose();

  const key = new THREE.DirectionalLight(0xfffaf3, 1.75);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 9;
  key.shadow.normalBias = 0.05;
  key.shadow.bias = -0.0008;
  const rim = new THREE.DirectionalLight(0xeaf1ff, 1.3);
  scene.add(key, key.target, rim, rim.target);

  const pivot = new THREE.Group();
  scene.add(pivot);

  const textures = new Map<string, THREE.Texture>();
  const pending = new Set<Promise<void>>();
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const images = new THREE.TextureLoader();
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  let disposed = false;
  let current = "";
  let ticket = 0;
  const solo = layer();
  let model: { parts: Part[]; scene: boolean; shadow: { plane: THREE.Mesh; dispose(): void }; reach: number; flat?: boolean } | null = null;
  let size = new THREE.Vector3(1, 1, 1);
  const focus = new THREE.Vector3();
  let view: "front" | "hero" | "close" = "hero";
  let spin = false;
  let sway = 0; // phase of the slow turn of a composed scene

  const now = { yaw: 0, pitch: 0, zoom: 1, fx: 0, fy: 0, fz: 0 };
  const goal = { ...now };

  function texture(name: string, srgb: boolean, tiles: number, turn = 0) {
    const id = `${name}@${tiles}@${turn}`;
    let t = textures.get(id);
    if (!t) {
      // A texture that fails to load leaves a plain material; it must not block the studio.
      const wait = new Promise<void>((done) => (t = images.load(asset(`/textures/${name}.jpg`), () => done(), undefined, () => done()))).then(() => {
        pending.delete(wait);
        wake();
      });
      pending.add(wait);
      t = t!;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.setScalar(tiles);
      t.rotation = turn;
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      textures.set(id, t);
    }
    return t;
  }

  function build(name: string, turn = 0) {
    const { tint, lift, map_, normal_, tiles = 1, bump = 1, edge, optics, worn = !LOOKS[name]?.side, ...rest }: Look = LOOKS[name] ?? { roughness: 0.6 };
    const m = new THREE.MeshPhysicalMaterial({ ...rest, vertexColors: true });
    m.name = name;
    // Fabric albedo is a light grey weave: linear data keeps the tint accurate.
    if (map_) m.map = texture(map_, ["walnut", "maple", "teak", "mdf", "photos", "recycled", "cork", "soap", "bark", "endgrain"].includes(map_), tiles, turn);
    if (normal_) {
      m.normalMap = texture(`${normal_}_n`, false, tiles, turn);
      m.normalScale.setScalar(bump);
    }
    if (worn) {
      m.roughnessMap = texture("smudge", false, 0.7);
      m.roughness = Math.min(1, m.roughness / 0.82); // the map averages 0.82
    }
    if (edge || optics) {
      m.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `${optics ? OPTICS[optics] : ""}
          ${edge ? `diffuseColor.a = mix(diffuseColor.a, ${edge.toFixed(2)}, pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.5));
          diffuseColor.a = max(diffuseColor.a, min(1., dot(outgoingLight, vec3(.333)) - .55)); // reflections stay visible on clear glass` : ""}
          #include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => `edge${edge}${optics}`;
    }
    return m;
  }

  function paint(part: Part) {
    const { color } = part.layer;
    for (const [name, m] of part.looks) {
      const { tint, lift = 0 }: Look = LOOKS[name] ?? (name.startsWith("base") ? { tint: 1 } : {});
      if (!tint) continue;
      m.color.copy(color).multiplyScalar(tint).lerp(new THREE.Color(1, 1, 1), lift);
      // Sheen on a dark cloth reads as dust; follow the cloth colour instead.
      if (m.sheen) m.sheenColor.copy(color).lerp(new THREE.Color(1, 1, 1), name === "base_plush" ? 0.3 : 0.05);
    }
    drawPrint(part);
  }

  /** The print has its own 0-1 UV, so the relief of the material behind it is repeated to the same physical scale. */
  function findUnder(part: Part) {
    const { print } = part;
    if (!print) return;
    const { position: p, normal: n, uv } = print.geometry.attributes, idx = print.geometry.index;
    if (!p || !n || !uv || !idx) return;
    const at = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number) => new THREE.Vector3().fromBufferAttribute(a as THREE.BufferAttribute, i);
    // The triangle nearest to the middle of the artwork.
    let best = 0, near = Infinity;
    for (let i = 0; i < idx.count; i += 3) { const v = idx.getX(i), d = Math.hypot(uv.getX(v) - 0.5, uv.getY(v) - 0.5); if (d < near) [near, best] = [d, i]; }
    const [a, b, c] = [0, 1, 2].map((k) => idx.getX(best + k)) as [number, number, number], m = print.matrixWorld;
    const [A, B, C] = [a, b, c].map((v) => at(p, v).applyMatrix4(m)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    const out = at(n, a).transformDirection(m), from = A.clone().add(B).add(C).divideScalar(3).addScaledVector(out, 0.5);
    const hit = new THREE.Raycaster(from, out.clone().negate(), 0, 2).intersectObject(part.root, true).find((h) => h.object !== print);
    const name = ((hit?.object as THREE.Mesh | undefined)?.material as THREE.Material | undefined)?.name ?? "", look = LOOKS[name];
    if (!look?.normal_) return;
    const uvOf = (v: number) => new THREE.Vector2(uv.getX(v), uv.getY(v)), u1 = uvOf(b).sub(uvOf(a)), u2 = uvOf(c).sub(uvOf(a)), det = u1.x * u2.y - u2.x * u1.y;
    if (!det) return;
    const e1 = B.clone().sub(A), e2 = C.clone().sub(A);
    const wide = e1.clone().multiplyScalar(u2.y).addScaledVector(e2, -u1.y).divideScalar(det).length(), high = e2.clone().multiplyScalar(u1.x).addScaledVector(e1, -u2.x).divideScalar(det).length();
    const map = texture(`${look.normal_}_n`, false, look.tiles ?? 1).clone(), k = (look.tiles ?? 1) / 10;
    map.repeat.set(wide * k, high * k);
    // The image may still be on its way; a copy made earlier has to be told when it arrives.
    const later: Promise<void> = Promise.all(pending).then(() => {
      pending.delete(later);
      if (!model?.parts.includes(part)) return map.dispose();
      map.needsUpdate = true;
      part.under = { map, bump: look.bump ?? 1 };
      drawPrint(part);
    });
    pending.add(later);
  }

  function drawPrint({ id, print, layer: l, under }: Part) {
    if (!print) return;
    const { ink, relief, color } = l, { canvas: source, technique } = l.art;
    print.visible = !!source && source.width > 0;
    if (!source || !source.width) return wake();
    const k = Math.min(1, ART_MAX / Math.max(source.width, source.height));
    const w = Math.max(1, Math.round(source.width * k));
    const h = Math.max(1, Math.round(source.height * k));
    if (ink.width !== w || ink.height !== h || !l.inkMap || !l.reliefMap) {
      ink.width = relief.width = w;
      ink.height = relief.height = h;
      l.inkMap?.dispose();
      l.reliefMap?.dispose();
      l.inkMap = new THREE.CanvasTexture(ink);
      l.reliefMap = new THREE.CanvasTexture(relief);
      l.inkMap.colorSpace = THREE.SRGBColorSpace;
      for (const t of [l.inkMap, l.reliefMap]) {
        t.flipY = false; // glTF UV origin
        t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      }
    }
    const { inkMap, reliefMap } = l;
    const c = ink.getContext("2d")!;
    const r = relief.getContext("2d")!;
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, w, h);
    c.drawImage(source, 0, 0, w, h);

    const m = l.material;
    m.setValues({ color: 0xffffff, metalness: 0, roughness: 0.6, clearcoat: 0, clearcoatRoughness: 0.2, opacity: 1, bumpScale: 0, sheen: 0 });
    let flat: THREE.Color | null = null;
    let raised = false;
    if (technique === "LASER_ENGRAVE") {
      const burn = LASER[id];
      flat = burn ? new THREE.Color(burn.color) : color.clone().multiplyScalar(color.r + color.g + color.b > 0.35 ? 0.42 : 1).lerp(new THREE.Color(1, 1, 1), color.r + color.g + color.b > 0.35 ? 0 : 0.18);
      m.setValues({ metalness: burn?.metalness ?? 0, roughness: burn?.roughness ?? 0.8, opacity: burn && !burn.metalness ? 0.86 : 1, bumpScale: -1.2 });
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
    const grainWas = m.normalMap;
    m.normalMap = raised ? null : (under?.map ?? null);
    if (under) m.normalScale.setScalar(under.bump * 0.8);
    if (grainWas !== m.normalMap || bumpWas !== m.bumpMap || mapWas !== m.map) m.needsUpdate = true;
    wake();
  }

  const pose = () => (model?.scene ? SCENE : (POSES[current] ?? HERO));
  function aim(reset: boolean) {
    const hero = pose();
    goal.fx = goal.fy = goal.fz = 0;
    goal.zoom = 1;
    if (view === "hero") Object.assign(goal, { yaw: hero.yaw, pitch: hero.pitch });
    else Object.assign(goal, { yaw: 0, pitch: model!.flat ? 1.5 : 0.03 });
    if (view === "close") Object.assign(goal, { zoom: closeZoom(), fx: focus.x, fy: focus.y, fz: model!.flat ? focus.z : 0 });
    // Take the short way round after auto-rotate.
    now.yaw = THREE.MathUtils.euclideanModulo(now.yaw - goal.yaw + Math.PI, Math.PI * 2) - Math.PI + goal.yaw;
    if (reset || calm.matches) Object.assign(now, goal);
    wake();
  }

  function closeZoom() {
    return THREE.MathUtils.clamp(0.92 / model!.reach, 1.25, 3);
  }

  function place() {
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const { yaw, pitch, fit = 1 } = pose();
    // The corners of an open box are empty, so it may come closer than its bounding box says.
    const wide = ((size.x * Math.cos(yaw) + size.z * Math.abs(Math.sin(yaw))) / 2) * (model?.scene ? 0.9 : 1);
    const tall = (size.y * Math.cos(pitch) + size.z * Math.sin(pitch)) / 2;
    const d = ((Math.max(tall, wide / camera.aspect) / half) * 1.14 + size.z / 2) / now.zoom / fit;
    pivot.rotation.y = -now.yaw;
    camera.position.set(now.fx, now.fy + Math.sin(now.pitch) * d, now.fz + Math.cos(now.pitch) * d);
    camera.lookAt(now.fx, now.fy, now.fz);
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
    // An open box is only worth seeing from the front: it sways instead of turning round.
    if (turning && model!.scene) goal.yaw = SCENE.yaw + Math.sin((sway += dt * 0.45)) * 0.34;
    else if (turning) goal.yaw -= dt * 0.45;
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
    goal.pitch = THREE.MathUtils.clamp(goal.pitch + pitch, -0.15, model?.flat ? 1.5 : 1.1);
    wake();
  };
  let dragging: { id: number; x: number; y: number } | null = null;
  const down = (e: PointerEvent) => {
    if (e.button) return;
    dragging = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (model?.scene) spin = false; // the visitor has taken over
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
    if (model?.scene) spin = false;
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

  function free(part: Part) {
    part.root.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    const shared = new Set(textures.values());
    for (const m of part.looks.values()) {
      for (const t of Object.values(m)) if (t instanceof THREE.Texture && !shared.has(t)) t.dispose();
      m.dispose();
    }
    part.under?.map.dispose();
    if (part.layer !== solo) freeLayer(part.layer);
  }
  function unload() {
    if (!model) return;
    pivot.clear();
    model.parts.forEach(free);
    model.shadow.dispose();
    model = null;
  }

  async function fetchPart(id: string, file: string | null | undefined, on: Layer, prop = false): Promise<Part> {
    const gltf = await loader.loadAsync(file ?? asset(`/models/${encodeURIComponent(id)}.glb`));
    const looks = new Map<string, THREE.MeshPhysicalMaterial>();
    let print: THREE.Mesh | undefined;
    gltf.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const own = o.material as THREE.MeshPhysicalMaterial, name = own.name;
      const g = o.geometry as THREE.BufferGeometry;
      if (!g.attributes.normal) g.computeVertexNormals();
      if (name === "print") {
        o.material = on.material;
        o.renderOrder = 1;
        o.receiveShadow = true;
        print = o;
        return;
      }
      // Uploaded models keep their own materials, except for names this viewer knows.
      const keep = !!file && !(name in LOOKS);
      if (!keep && !g.attributes.color) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 3).fill(1), 3));
      if (!looks.has(name)) looks.set(name, keep ? own : build(name, id === "board" ? Math.PI / 2 : 0)); // the grain of a board runs along its length
      if (!keep) own.dispose();
      o.material = looks.get(name)!;
      o.castShadow = !/clear|frost|crystal/.test(name);
      o.receiveShadow = true;
    });
    const part = { id, root: gltf.scene, looks, print, layer: on };
    if (!print && !prop) { free(part); throw new Error(`Model ${id} has no print area`); }
    return part;
  }

  /** Puts loaded parts on the stage: centring, contact shadow, lights and camera range. */
  function show(parts: Part[], root: THREE.Object3D, scene_: boolean, hover: number) {
    const box = new THREE.Box3().setFromObject(root);
    box.getSize(size);
    root.position.sub(box.getCenter(new THREE.Vector3()));
    root.updateMatrixWorld(true);
    const holder = new THREE.Group();
    holder.add(root);
    pivot.add(holder);

    const span = Math.max(size.x, size.z) * 2;
    const reach = Math.max(size.y * 0.35, 1) + hover;
    holder.position.y = size.y / 2 + hover;
    pivot.updateMatrixWorld(true);
    const shadow = contactShadow(renderer, scene, holder, span, reach);
    holder.position.y = 0;
    shadow.plane.position.y = -size.y / 2 - hover - 0.01;
    pivot.add(shadow.plane);

    const r = size.length() / 2;
    key.position.set(-r * 1.05, r * 1.45, r * 2.3);
    rim.position.set(r * 1.5, r, -r * 1.4);
    Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 5 });
    key.shadow.camera.updateProjectionMatrix();
    camera.near = r * 0.05;
    camera.far = r * 40;
    camera.updateProjectionMatrix();
    model = { parts, scene: scene_, shadow, reach: 1 };
    parts.forEach((p) => (findUnder(p), paint(p)));
  }

  return {
    async load(id, file) {
      const mine = ++ticket;
      const part = await fetchPart(id, file, solo);
      // A newer load, or dispose, won the race.
      if (disposed || mine !== ticket) return free(part);
      unload();
      current = id;
      if (file) { // other tools export in metres; lights, bias and shadow expect centimetres
        const raw = new THREE.Box3().setFromObject(part.root).getSize(new THREE.Vector3());
        part.root.scale.multiplyScalar(20 / Math.max(raw.x, raw.y, raw.z));
      }
      show([part], part.root, false, POSES[id]?.hover ?? 0);
      const print = part.print!;
      pivot.rotation.y = 0; // measured upright: show() left the matrices lifted, and the last product may have been turned
      pivot.updateMatrixWorld(true);
      print.geometry.computeBoundingBox();
      print.geometry.boundingBox!.getCenter(focus).applyMatrix4(print.matrixWorld);
      const area = new THREE.Box3().setFromObject(print).getSize(new THREE.Vector3());
      model!.flat = area.y < Math.min(area.x, area.z) / 4; // printed on its upper side: "front" looks down on it
      model!.reach = Math.max(area.x / size.x, model!.flat ? area.z / size.z : area.y / size.y);
      aim(true);
      // Resolve once the textures are in, so the first picture is complete.
      await Promise.all(pending);
      if (!disposed && mine === ticket) wake();
    },
    async compose(list, cleared) {
      const mine = ++ticket;
      const done = await Promise.allSettled(list.map(async (p) => {
        const on = layer();
        on.color.set(p.color);
        if (p.art) on.art = p.art;
        try { return { ...p, part: await fetchPart(p.id, p.file, on, !p.art) }; } catch (e) { freeLayer(on); throw e; }
      }));
      await cleared;
      const ok = done.flatMap((d) => (d.status === "fulfilled" ? [d.value] : []));
      if (disposed || mine !== ticket) return ok.forEach((p) => free(p.part));
      const failed = done.find((d) => d.status === "rejected");
      if (done[0]?.status !== "fulfilled" || ok.length < Math.min(2, list.length)) { ok.forEach((p) => free(p.part)); throw failed?.reason ?? new Error("Empty scene"); }
      if (failed) console.error(failed.reason);
      unload();
      const root = new THREE.Group();
      for (const { part, at: [x, y, z] = [0, 0, 0], turn: [tx, ty, tz] = [0, 0, 0], size: longest, file } of ok) {
        const box = new THREE.Box3().setFromObject(part.root), dim = box.getSize(new THREE.Vector3());
        if (file && longest) part.root.scale.multiplyScalar(longest / Math.max(dim.x, dim.y, dim.z));
        box.setFromObject(part.root);
        const mid = box.getCenter(new THREE.Vector3());
        if (part.print) part.root.position.sub(new THREE.Vector3(mid.x, box.min.y, mid.z)); // stands on its base
        const stand = new THREE.Group();
        stand.add(part.root);
        stand.rotation.set(tx, ty, tz, "YXZ");
        stand.position.set(x, y, z);
        root.add(stand);
      }
      view = "hero";
      sway = 0;
      show(ok.map((p) => p.part), root, true, 0);
      aim(true);
      await Promise.all(pending);
      if (!disposed && mine === ticket) wake();
    },
    focusPart(id) {
      const part = model?.scene ? model.parts.find((p) => p.id === id) : undefined;
      if (!model?.scene) return;
      aim(false);
      if (!part) return;
      spin = false;
      // The pivot turns the scene, so aim at where this part ends up at the resting angle.
      pivot.rotation.y = 0;
      pivot.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(part.root), mid = box.getCenter(new THREE.Vector3()), dim = box.getSize(new THREE.Vector3());
      const yaw = SCENE.yaw * 0.5;
      Object.assign(goal, { yaw, zoom: THREE.MathUtils.clamp((size.y * 0.6) / Math.max(dim.y, dim.x), 1.2, 2.1), fx: mid.x * Math.cos(yaw) - mid.z * Math.sin(yaw), fy: mid.y });
      if (calm.matches) Object.assign(now, goal);
      wake();
    },
    setColor(hex) {
      solo.color.set(hex);
      if (model && !model.scene) paint(model.parts[0]!);
    },
    setArtwork(source, technique) {
      solo.art = { canvas: source, technique };
      if (model && !model.scene) drawPrint(model.parts[0]!);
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
      // Always square and 1200 px: the proof must not depend on the shape of the customer's screen.
      renderer.setPixelRatio(1);
      renderer.setSize(1200, 1200, false);
      camera.aspect = 1;
      camera.updateProjectionMatrix();
      render();
      const shot = new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Snapshot failed"))), "image/png"));
      resize();
      return shot;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      listeners.abort();
      sizes.disconnect();
      sight.disconnect();
      unload();
      textures.forEach((t) => t.dispose());
      freeLayer(solo);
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
