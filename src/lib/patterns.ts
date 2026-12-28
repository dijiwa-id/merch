import type { Design } from "./types.ts";

export type Ctx = CanvasRenderingContext2D;
type Box = { x: number; y: number; w: number; h: number };
/** Bidang yang harus bebas motif: panel nama. `curved` untuk lengkung dan medali; `inside` menguji satu titik. */
export type Hole = { box: Box; curved: boolean; inside: (x: number, y: number) => boolean };
type Name = Exclude<Design["pattern"], "none">;
type Brush = { c: Ctx; r: Box; hole: Hole | null; band: boolean; unit: number; accent: string; ink: string; mono: boolean };

export const mix = (a: string, b: string, k: number) =>
  "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");

const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Motif yang mengisi bidang sampai tepi. Hanya ini yang butuh bleed; motif lain selalu utuh di dalam garis potong. */
export const FULL_BLEED: readonly Design["pattern"][] = ["facet", "sunburst", "rattan", "wave"];

type Cell = { x: number; y: number; w: number; h: number; col: number; row: number };
type Grid = { cells: Cell[]; /** Titik temu empat petak yang semuanya terisi. */ joints: Cell[]; xs: number[]; ys: number[]; kept: (col: number, row: number) => boolean };

/**
 * Membagi bidang menjadi petak utuh: `s` lebar petak yang diinginkan, `q` tinggi dibagi lebar.
 * Garis petak selalu jatuh tepat di tepi cetak dan di tepi panel, jadi tidak ada motif yang terpotong.
 */
function grid({ r, hole }: Brush, s: number, q = 1): Grid {
  if (hole?.curved) s *= 0.62; // petak lebih kecil mengikuti lengkung lebih rapat
  const cut = (from: number, length: number, n: number) => Array.from({ length: n }, (_, i) => from + (i * length) / n);
  const times = (length: number, size: number) => Math.max(1, Math.round(length / size));
  let xs: number[], ys: number[], blocked: (col: number, row: number) => boolean = () => false;
  if (hole && !hole.curved) {
    const { box } = hole, left = box.x - r.x, top = box.y - r.y;
    const small = Math.min(left, top), w = small / times(small, s), h = w * q;
    const kx = times(left, w), ky = times(top, h), nx = times(box.w, w), ny = times(box.h, h);
    xs = [...cut(r.x, left, kx), ...cut(box.x, box.w, nx), ...cut(box.x + box.w, r.x + r.w - box.x - box.w, kx), r.x + r.w];
    ys = [...cut(r.y, top, ky), ...cut(box.y, box.h, ny), ...cut(box.y + box.h, r.y + r.h - box.y - box.h, ky), r.y + r.h];
    blocked = (col, row) => col >= kx && col < kx + nx && row >= ky && row < ky + ny;
  } else {
    // Sisi pendek menentukan ukuran petak; sisi panjang punya cukup petak untuk menyerap pembulatan.
    const w = r.h / q < r.w ? r.h / times(r.h, s * q) / q : r.w / times(r.w, s);
    xs = [...cut(r.x, r.w, times(r.w, w)), r.x + r.w];
    ys = [...cut(r.y, r.h, times(r.h, w * q)), r.y + r.h];
    if (hole) blocked = (col, row) => {
      for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) if (hole.inside(xs[col]! + ((xs[col + 1]! - xs[col]!) * i) / 4, ys[row]! + ((ys[row + 1]! - ys[row]!) * j) / 4)) return true;
      return false;
    };
  }
  const nx = xs.length - 1, ny = ys.length - 1, open: boolean[] = [];
  for (let row = 0; row < ny; row++) for (let col = 0; col < nx; col++) open.push(!blocked(col, row));
  const kept = (col: number, row: number) => col >= 0 && row >= 0 && col < nx && row < ny && open[row * nx + col]!;
  const cells: Cell[] = [], joints: Cell[] = [];
  for (let row = 0; row < ny; row++) for (let col = 0; col < nx; col++) {
    const w = xs[col + 1]! - xs[col]!, h = ys[row + 1]! - ys[row]!;
    if (kept(col, row)) cells.push({ x: xs[col]! + w / 2, y: ys[row]! + h / 2, w, h, col, row });
    if (kept(col, row) && kept(col - 1, row) && kept(col, row - 1) && kept(col - 1, row - 1)) joints.push({ x: xs[col]!, y: ys[row]!, w: Math.min(w, xs[col]! - xs[col - 1]!), h: Math.min(h, ys[row]! - ys[row - 1]!), col, row });
  }
  return { cells, joints, xs, ys, kept };
}
/** Menggambar di tengah setiap petak dalam satuan lebar petak; bentuk tidak pernah gepeng. */
function each(c: Ctx, cells: Cell[], q: number, draw: (s: number, cell: Cell) => void) {
  for (const cell of cells) { c.save(); c.translate(cell.x, cell.y); draw(Math.min(cell.w, cell.h / q), cell); c.restore(); }
}

/** Garis paling tipis 0,1 mm supaya tetap tercetak di produk kecil. */
const pen = (c: Ctx, w: number) => { c.lineWidth = Math.max(w, 0.1); };
const poly = (c: Ctx, points: number[][]) => { c.beginPath(); for (const [x, y] of points) c.lineTo(x!, y!); c.closePath(); };
const dot = (c: Ctx, x: number, y: number, R: number) => { c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.fill(); };
const turns = (n: number, f: (angle: number, i: number) => void) => { for (let i = 0; i < n; i++) f((i * Math.PI * 2) / n, i); };
const petals = (c: Ctx, n: number, f: (i: number) => void) => turns(n, (a, i) => { c.save(); c.rotate(a); f(i); c.restore(); });

/** Ranting dari (0,0) ke atas sepanjang `len`; daun terpanjang `leaf`. */
function sprig(c: Ctx, len: number, leaf: number, bend: number, shade: () => number) {
  pen(c, leaf * 0.085);
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(bend, -len / 2, 0, -len); c.stroke();
  for (let i = 1; i <= 7; i++) for (const side of [-1, 1]) {
    const t = i / 7.5, L = leaf * (1.05 - t * 0.65);
    c.save(); c.translate(2 * t * (1 - t) * bend, -len * t); c.rotate(side * (0.95 - t * 0.35)); c.globalAlpha *= shade();
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.34, -L * 0.5, 0, -L); c.quadraticCurveTo(-L * 0.34, -L * 0.5, 0, 0); c.fill();
    c.restore();
  }
}

export const DRAW: Record<Name, (b: Brush) => void> = {
  deco(b) {
    const { c, unit } = b, g = grid(b, unit * 0.9, 0.5);
    each(c, g.cells, 0.5, (s, { h }) => {
      c.translate(0, h / 2); const line = s * 0.045;
      pen(c, line);
      for (const k of [0.48, 0.345, 0.21]) { c.beginPath(); c.arc(0, -line / 2, s * k - line / 2, Math.PI, 0); c.stroke(); }
      c.beginPath(); c.arc(0, -line / 2, s * 0.08, Math.PI, 0); c.fill();
    });
    each(c, g.joints, 0.5, (s) => { poly(c, [[0, s * 0.02], [s * 0.045, s * 0.085], [0, s * 0.15], [-s * 0.045, s * 0.085]]); c.fill(); });
  },
  facet(b) {
    const { c, unit, accent, ink, mono } = b, rnd = random(7), g = grid(b.hole?.curved ? { ...b, hole: null } : b, unit * (b.hole && !b.hole.curved ? 0.5 : 1.05));
    const at = g.ys.map((y, row) => g.xs.map((x, col) => {
      const free = g.kept(col, row) && g.kept(col - 1, row) && g.kept(col, row - 1) && g.kept(col - 1, row - 1);
      const dx = rnd() - 0.5, dy = rnd() - 0.5;
      return free ? [x + dx * 0.6 * (g.xs[col + 1]! - x), y + dy * 0.6 * (g.ys[row + 1]! - y)] : [x, y];
    }));
    const shades = [accent, mix(accent, "#ffffff", 0.35), mix(accent, "#000000", 0.25), mix(accent, ink, 0.5), mix(accent, "#ffffff", 0.6)];
    c.lineJoin = "round";
    for (const { col, row } of g.cells) {
      const [p, q, s, t] = [at[row]![col]!, at[row]![col + 1]!, at[row + 1]![col + 1]!, at[row + 1]![col]!];
      for (const tri of rnd() < 0.5 ? [[p, q, s], [p, s, t]] : [[p, q, t], [q, s, t]]) {
        poly(c, tri); pen(c, unit * (mono ? 0.045 : 0.01));
        if (!mono) { c.fillStyle = c.strokeStyle = shades[Math.floor(rnd() * shades.length)]!; c.fill(); }
        c.stroke();
      }
    }
  },
  botanical(b) {
    const { c, r, unit, mono } = b, rnd = random(7), shade = () => (mono ? 1 : 0.65 + rnd() * 0.35);
    if (b.band) {
      // Rumpun tumbuh dari tepi bawah; ranting paling pinggir tegak dan berjarak supaya daunnya utuh.
      const leaf = Math.min(unit * 0.42, r.h * 0.3), side = leaf * 0.95, n = Math.max(2, Math.round((r.w - 2 * side) / (leaf * (mono ? 1.85 : 1.4))));
      for (let i = 0; i <= n; i++) {
        const len = (r.h - leaf * 0.42) * (0.62 + rnd() * 0.36), lean = Math.min(1, (Math.min(i, n - i) * (r.w - 2 * side)) / n / len) * (rnd() - 0.5) * 0.4;
        c.save(); c.translate(r.x + side + (i * (r.w - 2 * side)) / n, r.y + r.h); c.rotate(lean); sprig(c, len, leaf, (rnd() - 0.5) * leaf * 0.5, shade); c.restore();
      }
      return;
    }
    const g = grid(b, unit * 0.95);
    for (const list of [g.cells, g.joints]) each(c, list, 1, (s) => {
      if (list === g.joints) s *= 0.62;
      c.rotate(rnd() * Math.PI * 2); c.translate(0, s * 0.42); sprig(c, s * 0.8, s * 0.37, (rnd() - 0.5) * s * 0.16, shade);
    });
  },
  kawung(b) {
    const { c, unit } = b, g = grid(b, unit * 0.9);
    each(c, g.cells, 1, (s) => {
      for (let k = 0; k < 4; k++) {
        c.save(); c.rotate(Math.PI / 4 + (k * Math.PI) / 2);
        c.beginPath(); c.ellipse(s * 0.35, 0, s * 0.27, s * 0.145, 0, 0, Math.PI * 2);
        c.ellipse(s * 0.35, 0, s * 0.13, s * 0.03, 0, 0, Math.PI * 2, true); c.fill("evenodd");
        c.restore();
      }
      dot(c, 0, 0, s * 0.05);
      for (const k of [-1, 1]) { dot(c, k * s * 0.44, 0, s * 0.03); dot(c, 0, k * s * 0.44, s * 0.03); }
    });
  },
  floral(b) {
    const { c, unit, accent, ink, mono } = b, rnd = random(7), g = grid(b, unit * 1.02), leaf = mix(accent, ink, 0.55);
    // Satu nada: isi dikosongkan dulu supaya garis di belakang tidak menembus kelopak.
    const paint = (fill: string) => {
      if (mono) { c.save(); c.globalCompositeOperation = "destination-out"; c.fill(); c.restore(); } else { c.fillStyle = fill; c.fill(); }
      c.strokeStyle = mono ? accent : mix(accent, "#000000", 0.28); pen(c, unit * (mono ? 0.026 : 0.014)); c.stroke();
    };
    const petal = (L: number, w: number) => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-w, -L * 0.35, -w * 0.95, -L * 1.02, -w * 0.12, -L * 0.93); c.quadraticCurveTo(0, -L * 0.86, w * 0.12, -L * 0.93); c.bezierCurveTo(w * 0.95, -L * 1.02, w, -L * 0.35, 0, 0); };
    for (const list of [g.joints, g.cells]) each(c, list, 1, (s) => {
      const R = s * (list === g.cells ? 0.33 : 0.24);
      c.rotate(rnd() * 6.3);
      for (let i = 0; i < 3; i++) { c.save(); c.rotate(0.5 + i * 2.1); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(R * 0.55, -R * 0.95, 0, -R * 1.42); c.quadraticCurveTo(-R * 0.46, -R * 0.9, 0, 0); paint(leaf); c.beginPath(); c.moveTo(0, -R * 0.8); c.lineTo(0, -R * 1.3); c.stroke(); c.restore(); }
      for (const [n, k, light] of [[7, 1, 0.12], [6, 0.72, 0.34], [5, 0.45, 0.55]] as const)
        for (let i = 0; i < n; i++) { c.save(); c.rotate((i * Math.PI * 2) / n + k * 2); petal(R * k, R * k * 0.62); paint(mix(accent, "#ffffff", light)); c.restore(); }
      c.beginPath(); c.arc(0, 0, R * 0.13, 0, Math.PI * 2); paint(mix(accent, ink, 0.5));
    });
  },
  arabesque(b) {
    const { c, unit } = b, g = grid(b, unit * 0.98);
    const star = (R: number, k: number) => { c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, q = i % 2 ? R * k : R; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); };
    const diamond = (q: number) => poly(c, [[q, 0], [0, q], [-q, 0], [0, -q]]);
    each(c, g.cells, 1, (s) => { pen(c, s * 0.038); star(s * 0.47, 0.765); c.stroke(); pen(c, s * 0.02); star(s * 0.385, 0.765); c.stroke(); star(s * 0.23, 0.5); c.fill(); });
    each(c, g.joints, 1, (s) => { pen(c, s * 0.02); diamond(s * 0.2); c.stroke(); diamond(s * 0.13); c.fill(); });
  },
  celestial(b) {
    const { c, unit } = b, rnd = random(7), g = grid(b, unit * 0.46), spots = new Map<string, number[]>();
    const spark = (R: number) => { c.beginPath(); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; c[i ? "lineTo" : "moveTo"](Math.cos(a) * R, Math.sin(a) * R); c.quadraticCurveTo(0, 0, Math.cos(a + Math.PI / 2) * R, Math.sin(a + Math.PI / 2) * R); } c.fill(); };
    each(c, g.cells, 1, (s, { col, row, x, y }) => {
      const kind = (col * 2 + row) % 13, big = kind === 0 || kind === 4 || kind === 9;
      const dx = big ? 0 : (rnd() - 0.5) * s * 0.5, dy = big ? 0 : (rnd() - 0.5) * s * 0.5;
      c.translate(dx, dy);
      if (kind === 4) { const R = s * 0.42; c.translate(-R * 0.1, 0); c.beginPath(); c.arc(0, 0, R, 0.6, Math.PI * 2 - 0.6); c.arc(R * 0.42, 0, R * 0.7, Math.PI * 2 - 0.92, 0.92, true); c.closePath(); c.fill(); }
      else if (big) spark(s * (0.36 + rnd() * 0.1));
      else dot(c, 0, 0, Math.max(0.12, s * (0.035 + rnd() * 0.055)));
      if (!big) spots.set(`${col},${row}`, [x + dx, y + dy]);
    });
    pen(c, unit * 0.014);
    for (const { col, row } of g.cells) if ((col * 2 + row) % 13 === 5) { const p = spots.get(`${col},${row}`), q = spots.get(`${col + 1},${row}`); if (p && q) { c.beginPath(); c.moveTo(p[0]!, p[1]!); c.lineTo(q[0]!, q[1]!); c.stroke(); } }
  },
  sunburst({ c, r, band, accent, ink, mono }) {
    c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.clip();
    const cx = r.x + r.w / 2, cy = band ? r.y + r.h : r.y + r.h / 2, R = Math.hypot(r.w, r.h), n = 48, step = Math.PI / n;
    // Sinar simetris terhadap sumbu tegak.
    for (let i = 0; i < n; i++) {
      const a = i * 2 * step - Math.PI / 2, half = step * (mono ? 0.4 : 0.58);
      if (!mono) c.fillStyle = [accent, mix(accent, "#ffffff", 0.35), mix(accent, ink, 0.45)][Math.min(i, n - i) % 3]!;
      c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, a - half, a + half); c.closePath(); c.fill();
    }
  },
  mendung(b) {
    // Megamendung: awan bertingkat dengan ekor meruncing, dari garis luar ke dalam. Lebar 2,5 dan tinggi 1,06 satuan.
    const { c, unit, accent, ink, mono } = b, q = 0.46, g = grid(b, unit * 1.75, q);
    const cloud = () => { c.beginPath(); c.moveTo(-1.25, 0.34); c.bezierCurveTo(-0.95, 0.3, -0.9, 0.12, -0.72, 0.08); c.bezierCurveTo(-0.86, -0.3, -0.42, -0.46, -0.27, -0.24); c.bezierCurveTo(-0.2, -0.68, 0.4, -0.66, 0.4, -0.22); c.bezierCurveTo(0.62, -0.42, 0.95, -0.2, 0.8, 0.08); c.bezierCurveTo(0.98, 0.12, 1.0, 0.3, 1.25, 0.34); c.bezierCurveTo(0.9, 0.5, 0.62, 0.42, 0.5, 0.3); c.bezierCurveTo(0.3, 0.52, -0.1, 0.5, -0.2, 0.3); c.bezierCurveTo(-0.5, 0.5, -0.85, 0.5, -1.25, 0.34); c.closePath(); };
    for (const list of [g.joints, g.cells]) each(c, list, q, (s, { row }) => {
      const k = (s / 2.5) * (list === g.cells ? 0.95 : 0.6);
      c.translate(0, k * 0.05);
      for (const [i, z] of [1, 0.8, 0.6, 0.4].entries()) {
        c.save(); c.scale(k * z * (row % 2 ? -1 : 1), k * z); cloud(); c.restore();
        if (mono) { c.save(); c.globalCompositeOperation = "destination-out"; c.fill(); c.restore(); if (i === 3) c.fill(); pen(c, s * 0.016); c.stroke(); }
        else { c.fillStyle = mix(accent, i % 2 ? "#ffffff" : ink, [0, 0.55, 0.12, 0.8][i]!); c.fill(); }
      }
    });
  },
  terrazzo(b) {
    const { c, unit, accent, ink, mono } = b, rnd = random(7), shades = [accent, mix(accent, "#ffffff", 0.45), mix(accent, ink, 0.6), mix(accent, "#000000", 0.2)];
    each(c, grid(b, unit * 0.45).cells, 1, (s) => {
      const n = 4 + Math.floor(rnd() * 3), R = s * (0.17 + rnd() * 0.27), slack = s * 0.48 - R, turn = rnd() * 6, dx = (rnd() - 0.5) * 2 * slack, dy = (rnd() - 0.5) * 2 * slack;
      if (!mono) c.fillStyle = shades[Math.floor(rnd() * shades.length)]!;
      c.beginPath(); turns(n, (a) => { const q = R * (0.62 + rnd() * 0.38); c.lineTo(dx + Math.cos(turn + a) * q, dy + Math.sin(turn + a) * q); }); c.closePath(); c.fill();
    });
  },
  parang(b) {
    // Bilah parang berderet rapat; setiap petak memuat satu bilah utuh.
    const { c, unit } = b, q = 1.9, g = grid(b, unit * 0.46, q);
    each(c, g.cells, q, (s) => {
      c.scale(s * 1.5, s * 1.72); c.translate(-0.02, 0);
      c.beginPath(); c.moveTo(-0.3, -0.5);
      c.bezierCurveTo(0.2, -0.52, 0.42, -0.2, 0.16, 0.06); c.bezierCurveTo(0.02, 0.2, 0.08, 0.4, 0.34, 0.5);
      c.bezierCurveTo(-0.12, 0.52, -0.34, 0.24, -0.1, -0.04); c.bezierCurveTo(0.06, -0.22, -0.02, -0.42, -0.3, -0.5); c.fill();
    });
    each(c, g.joints, q, (s) => { const d = s * 0.075; poly(c, [[0, -d], [d * 1.6, 0], [0, d], [-d * 1.6, 0]]); c.fill(); });
  },
  truntum(b) {
    const { c, unit } = b, g = grid(b, unit * 0.62);
    for (const list of [g.cells, g.joints]) each(c, list, 1, (s) => {
      if (list === g.joints) s *= 0.55;
      petals(c, 8, (i) => { const L = s * (i % 2 ? 0.3 : 0.44), w = s * 0.06; c.beginPath(); c.moveTo(0, -s * 0.1); c.quadraticCurveTo(w * 1.5, -L * 0.7, 0, -L); c.quadraticCurveTo(-w * 1.5, -L * 0.7, 0, -s * 0.1); c.fill(); });
      dot(c, 0, 0, s * 0.06);
    });
  },
  songket(b) {
    const { c, unit, accent, mono } = b, light = mono ? accent : mix(accent, "#ffffff", 0.4), g = grid(b, unit * 0.95);
    for (const list of [g.cells, g.joints]) each(c, list, 1, (s) => {
      const q = s / 13.6, ring = list === g.cells ? 6 : 2;
      for (let y = -ring; y <= ring; y++) for (let x = -ring; x <= ring; x++) {
        const d = Math.abs(x) + Math.abs(y);
        if (list === g.cells ? d !== 6 && d !== 3 && d > 1 : d !== 2 && d !== 0) continue;
        c.fillStyle = d === ring ? accent : light;
        c.fillRect((x - 0.42) * q, (y - 0.42) * q, q * 0.84, q * 0.84);
      }
    });
  },
  rattan(b) {
    const { c, unit } = b;
    c.lineCap = "round";
    for (const { x, y, w, h } of grid(b.hole?.curved ? { ...b, hole: null } : b, unit * 0.62).cells) {
      const l = x - w / 2, t = y - h / 2, s = Math.min(w, h);
      pen(c, s * 0.07); c.beginPath();
      for (const o of [-0.1, 0.1]) { c.moveTo(x + o * w, t); c.lineTo(x + o * w, t + h); c.moveTo(l, y + o * h); c.lineTo(l + w, y + o * h); }
      c.stroke();
      pen(c, s * 0.05); poly(c, [[l, y], [x, t], [l + w, y], [x, t + h]]); c.stroke();
    }
  },
  guilloche(b) {
    // Setiap jalinan merapat jadi satu titik di kedua ujung, jadi garisnya tidak pernah putus di tepi.
    const { c, r, hole, unit } = b;
    const braid = (x: number, y: number, length: number, height: number) => {
      const n = Math.max(1, Math.round(height / (unit * 1.05))), h = height / n, waves = Math.max(1, Math.round(length / (h * 2.2)));
      pen(c, unit * 0.018);
      for (let row = 0; row < n; row++) for (let i = 0; i < 9; i++) {
        c.beginPath();
        for (let j = 0, m = waves * 48; j <= m; j++) {
          const t = j / m, near = Math.min(1, Math.min(t, 1 - t) * waves * 2.2), close = near * near * (3 - 2 * near);
          c.lineTo(x + length * (0.006 + t * 0.988), y + (row + 0.5) * h + h * close * (0.34 + 0.13 * Math.cos(t * waves * Math.PI * 2)) * Math.sin(t * waves * Math.PI * 3 + (i / 9) * Math.PI * 2));
        }
        c.stroke();
      }
    };
    if (!hole || hole.curved) return braid(r.x, r.y, r.w, r.h);
    const { box } = hole, top = box.y - r.y, left = box.x - r.x;
    for (const y of [r.y, box.y + box.h]) braid(r.x, y, r.w, top);
    for (const x of [r.x, box.x + box.w]) { c.save(); c.translate(x + left, box.y); c.rotate(Math.PI / 2); braid(0, 0, box.h, left); c.restore(); }
  },
  wave({ c, r, unit }) {
    // Lekuk mengecil ke tepi atas dan bawah, jadi garis terluar lurus dan tidak terpotong.
    const n = Math.max(4, Math.round(r.h / (unit * 0.17))), cx = r.x + r.w / 2;
    for (let i = 0; i <= n; i++) {
      const w = Math.max(unit * (i % 4 ? 0.02 : 0.05), 0.1), y0 = r.y + w / 2 + (i * (r.h - w)) / n, room = Math.min(1, Math.min(i, n - i) / (n * 0.3));
      pen(c, w); c.beginPath();
      for (let x = r.x; x <= r.x + r.w + unit / 14; x += unit / 14) { const t = (x - cx) / unit; c.lineTo(x, y0 + room * Math.min(unit, r.h * 0.4) * (0.42 * Math.sin(t * 0.9 + i * 0.11) + 0.16 * Math.sin(t * 2.1 - i * 0.17))); }
      c.stroke();
    }
  },
  quatrefoil(b) {
    const { c, unit } = b, g = grid(b, unit * 0.92);
    const foil = (a: number) => { c.beginPath(); for (let i = 0; i < 4; i++) { const t = (i * Math.PI) / 2; c.arc(Math.sin(t) * a, -Math.cos(t) * a, a, t - Math.PI, t); } c.closePath(); c.stroke(); };
    const spark = (q: number) => { c.beginPath(); for (let i = 0; i < 4; i++) { const t = (i * Math.PI) / 2; c.lineTo(Math.cos(t) * q, Math.sin(t) * q); c.quadraticCurveTo(0, 0, -Math.sin(t) * q, Math.cos(t) * q); } c.fill(); };
    each(c, g.cells, 1, (s) => { pen(c, s * 0.04); foil(s * 0.228); pen(c, s * 0.018); foil(s * 0.18); spark(s * 0.15); });
    each(c, g.joints, 1, (s) => spark(s * 0.14));
  },
  hexagon(b) {
    // Di bingkai satu baris segi enam; di bidang luas petaknya lebih tinggi dan selanya diisi baris bergeser.
    const { c, unit, accent, mono } = b, R3 = Math.sqrt(3), q = b.hole && !b.hole.curved ? 2 / R3 : R3, g = grid(b, unit * 0.62, q);
    const tints = [0.15, 0.4, 0.65].map((k) => (mono ? accent : mix(accent, "#ffffff", k)));
    const hex = (k: number) => poly(c, Array.from({ length: 6 }, (_, i) => [Math.sin((i * Math.PI) / 3) * k, Math.cos((i * Math.PI) / 3) * k]));
    c.lineJoin = "round";
    for (const list of [g.cells, g.joints]) each(c, list, q, (s, { col, row }) => {
      const R = s / R3, kind = (col * 3 + row * 5 + (list === g.joints ? 2 : 0)) % 7;
      pen(c, R * 0.06); hex(R * 0.92); c.stroke();
      if (kind === 0) { c.fillStyle = tints[(row + col) % 3]!; hex(R * 0.7); c.fill(); }
      else if (kind === 3) { pen(c, R * 0.04); hex(R * 0.62); c.stroke(); hex(R * 0.34); c.stroke(); }
      else if (kind === 5) dot(c, 0, 0, R * 0.1);
    });
  },
  herringbone(b) {
    // Kolom pas di tepi; setiap bilah yang tidak muat utuh dilewati, jadi ujungnya bergerigi rapi.
    const { c, r, hole, unit, accent, mono } = b, light = mono ? accent : mix(accent, "#ffffff", 0.38), g = grid(b.hole?.curved ? { ...b, hole: null } : b, unit * 0.9);
    for (let col = 0; col < g.xs.length - 1; col++) {
      const x = g.xs[col]!, w = (g.xs[col + 1]! - x) / 2, rise = w * 0.62, rows = Math.max(3, Math.round((r.h - rise) / (unit * 0.2))), h = (r.h - rise) / rows, t = h * (mono ? 0.6 : 0.82);
      for (let row = 0; row < rows; row++) for (const k of [0, 1]) {
        const y = r.y + row * h + (h - t) / 2, a = x + w * (k + 0.05), z = x + w * (k + 0.95), corners = [[a, y + (k ? rise : 0)], [z, y + (k ? 0 : rise)], [z, y + (k ? 0 : rise) + t], [a, y + (k ? rise : 0) + t]];
        const mid = [(a + z) / 2, y + rise / 2 + t / 2];
        if (hole && [...corners, mid].some(([px, py]) => hole.inside(px!, py!))) continue;
        c.fillStyle = (row + k) % 2 ? accent : light;
        poly(c, corners); c.fill();
      }
    }
  },
  palm(b) {
    const { c, unit, accent, ink, mono } = b, dark = mono ? accent : mix(accent, ink, 0.4), g = grid(b, unit * 1.0);
    for (const list of [g.joints, g.cells]) each(c, list, 1, (s, { col, row }) => {
      c.rotate(((row + col) % 2 ? 1 : -1) * 0.62); if (list === g.joints) s *= 0.7;
      const Z = s * 1.32; c.translate(0, Z * 0.23);
      pen(c, Z * 0.016); c.strokeStyle = dark;
      c.beginPath(); c.moveTo(0, Z * 0.1); c.quadraticCurveTo(Z * 0.03, -Z * 0.26, 0, -Z * 0.52); c.stroke();
      for (let i = 0; i < 9; i++) for (const k of [-1, 1]) {
        const t = i / 8, L = Z * (0.17 + 0.13 * Math.sin(Math.PI * (0.25 + t * 0.7))) * (1 - t * 0.35);
        c.save(); c.translate(Z * 0.03 * 2 * t * (1 - t), -Z * (0.02 + t * 0.48)); c.rotate(k * (1.25 - t * 0.95));
        c.fillStyle = k > 0 ? accent : dark;
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.1, -L * 0.45, k * L * 0.1, -L); c.quadraticCurveTo(-L * 0.1, -L * 0.45, 0, 0); c.fill();
        c.restore();
      }
    });
  },
};
