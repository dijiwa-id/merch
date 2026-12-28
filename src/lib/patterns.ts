import type { Design } from "./types.ts";

export type Ctx = CanvasRenderingContext2D;
type Brush = { c: Ctx; r: { x: number; y: number; w: number; h: number }; unit: number; accent: string; ink: string; mono: boolean };

export const mix = (a: string, b: string, k: number) =>
  "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");

/** Kisi simetris dari tengah bidang; baris ganjil bergeser `shift` kali lebar ubin. */
function tile({ c, r }: Brush, sx: number, sy: number, shift: number, draw: (row: number, col: number) => void) {
  const nx = Math.ceil(r.w / 2 / sx) + 1, ny = Math.ceil(r.h / 2 / sy) + 1;
  for (let row = -ny; row <= ny; row++) for (let col = -nx; col <= nx; col++) {
    c.save();
    c.translate(r.x + r.w / 2 + (col + (row & 1 ? shift : 0)) * sx, r.y + r.h / 2 + row * sy);
    draw(row, col);
    c.restore();
  }
}
/** Garis paling tipis 0,1 mm supaya tetap tercetak di produk kecil. */
const pen = ({ c, unit }: Brush, k: number) => { c.lineWidth = Math.max(unit * k, 0.1); };
const poly = (c: Ctx, points: number[][]) => { c.beginPath(); for (const [x, y] of points) c.lineTo(x!, y!); c.closePath(); };
const curve = ({ c, r, unit }: Brush, y: (x: number) => number) => { c.beginPath(); for (let x = r.x - unit; x <= r.x + r.w + unit; x += unit / 14) c.lineTo(x, y(x)); c.stroke(); };
const dot = (c: Ctx, x: number, y: number, R: number) => { c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.fill(); };

/** Motif garis halus dan wastra Nusantara. Semuanya berupa bentuk terpisah, jadi aman untuk grafir dan emboss. */
export const FINE = {
  parang(b) {
    const { c, r, unit } = b, s = unit * 1.15, p = s * 0.46;
    c.translate(r.x + r.w / 2, r.y + r.h / 2); c.rotate(-Math.PI / 4);
    const R = Math.hypot(r.w, r.h) / 2 + s, n = Math.ceil(R / s), m = Math.ceil(R / p);
    for (let i = -n; i <= n; i++) {
      for (let j = -m; j <= m; j++) {
        c.save(); c.translate(j * p, i * s); c.scale(s * 0.74, s * 0.74);
        c.beginPath(); c.moveTo(-0.3, -0.5);
        c.bezierCurveTo(0.2, -0.52, 0.42, -0.2, 0.16, 0.06); c.bezierCurveTo(0.02, 0.2, 0.08, 0.4, 0.34, 0.5);
        c.bezierCurveTo(-0.12, 0.52, -0.34, 0.24, -0.1, -0.04); c.bezierCurveTo(0.06, -0.22, -0.02, -0.42, -0.3, -0.5);
        c.fill(); c.restore();
        const d = s * 0.055, y = (i + 0.5) * s;
        poly(c, [[j * p, y - d], [j * p + d * 1.7, y], [j * p, y + d], [j * p - d * 1.7, y]]); c.fill();
      }
    }
  },
  truntum(b) {
    const { c, unit } = b, s = unit * 0.92;
    tile(b, s, s * 0.5, 0.5, () => {
      for (let i = 0; i < 8; i++) {
        c.save(); c.rotate((i * Math.PI) / 4);
        const L = s * (i % 2 ? 0.2 : 0.29), w = s * 0.042;
        c.beginPath(); c.moveTo(0, -s * 0.07); c.quadraticCurveTo(w * 1.5, -L * 0.7, 0, -L); c.quadraticCurveTo(-w * 1.5, -L * 0.7, 0, -s * 0.07); c.fill();
        c.restore();
      }
      dot(c, 0, 0, s * 0.042);
      dot(c, s / 2, 0, s * 0.022);
    });
  },
  songket(b) {
    const { c, unit, accent, mono } = b, q = unit * 0.1, s = q * 16, light = mono ? accent : mix(accent, "#ffffff", 0.4);
    tile(b, s, s / 2, 0.5, () => {
      for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
        const d = Math.abs(x) + Math.abs(y);
        if (d !== 6 && d !== 3 && d > 1) continue;
        c.fillStyle = d === 6 ? accent : light;
        c.fillRect((x - 0.42) * q, (y - 0.42) * q, q * 0.84, q * 0.84);
      }
    });
  },
  rattan(b) {
    const { c, unit } = b, s = unit * 0.72;
    c.lineCap = "round";
    tile(b, s, s, 0, () => {
      pen(b, 0.05); c.beginPath();
      for (const o of [-0.1, 0.1]) { c.moveTo(o * s, -s / 2); c.lineTo(o * s, s / 2); c.moveTo(-s / 2, o * s); c.lineTo(s / 2, o * s); }
      c.stroke();
      pen(b, 0.036); c.beginPath(); c.moveTo(-s / 2, 0); c.lineTo(0, -s / 2); c.lineTo(s / 2, 0); c.lineTo(0, s / 2); c.closePath(); c.stroke();
    });
  },
  guilloche(b) {
    const { r, unit } = b, s = unit * 1.5, L = unit * 2.4, cx = r.x + r.w / 2, n = Math.ceil(r.h / 2 / s) + 1;
    pen(b, 0.018);
    for (let row = -n; row <= n; row++) for (let i = 0; i < 9; i++) {
      const y0 = r.y + r.h / 2 + row * s, k = (i / 9) * Math.PI * 2;
      curve(b, (x) => { const t = ((x - cx) / L) * Math.PI * 2; return y0 + s * (0.3 + 0.2 * Math.cos(t / 2 + row * Math.PI)) * Math.sin(t * 1.5 + k); });
    }
  },
  wave(b) {
    const { r, unit } = b, s = unit * 0.17, cx = r.x + r.w / 2, n = Math.ceil((r.h / 2 + unit) / s);
    for (let i = -n; i <= n; i++) {
      pen(b, i % 4 ? 0.02 : 0.05);
      curve(b, (x) => { const t = (x - cx) / unit; return r.y + r.h / 2 + i * s + unit * (0.42 * Math.sin(t * 0.9 + i * 0.11) + 0.16 * Math.sin(t * 2.1 - i * 0.17)); });
    }
  },
  quatrefoil(b) {
    const { c, unit } = b, s = unit * 1.2;
    const foil = (a: number) => { c.beginPath(); for (let i = 0; i < 4; i++) { const t = (i * Math.PI) / 2; c.arc(Math.sin(t) * a, -Math.cos(t) * a, a, t - Math.PI, t); } c.closePath(); c.stroke(); };
    tile(b, s, s / 2, 0.5, () => {
      pen(b, 0.045); foil(s * 0.2);
      pen(b, 0.02); foil(s * 0.155);
      const q = s * 0.12;
      c.beginPath(); for (let i = 0; i < 4; i++) { const t = (i * Math.PI) / 2; c.lineTo(Math.cos(t) * q, Math.sin(t) * q); c.quadraticCurveTo(0, 0, -Math.sin(t) * q, Math.cos(t) * q); } c.fill();
    });
  },
  hexagon(b) {
    const { c, unit, accent, mono } = b, R = unit * 0.5, tints = [0.15, 0.4, 0.65].map((k) => (mono ? accent : mix(accent, "#ffffff", k)));
    const hex = (q: number) => poly(c, Array.from({ length: 6 }, (_, i) => [Math.sin((i * Math.PI) / 3) * q, Math.cos((i * Math.PI) / 3) * q]));
    c.lineJoin = "round";
    tile(b, R * Math.sqrt(3), R * 1.5, 0.5, (row, col) => {
      pen(b, 0.03); hex(R * 0.9); c.stroke();
      const kind = (((col * 3 + row * 5) % 7) + 7) % 7;
      if (kind === 0) { c.fillStyle = tints[((row % 3) + 3) % 3]!; hex(R * 0.7); c.fill(); }
      else if (kind === 3) { pen(b, 0.02); hex(R * 0.62); c.stroke(); hex(R * 0.34); c.stroke(); }
      else if (kind === 5) dot(c, 0, 0, R * 0.1);
    });
  },
  herringbone(b) {
    const { c, unit, accent, mono } = b, w = unit * 0.62, h = unit * 0.24, light = mono ? accent : mix(accent, "#ffffff", 0.38);
    tile(b, w * 2, h, 0, (row) => {
      for (const k of [-1, 1]) {
        c.fillStyle = (row & 1) === (k > 0 ? 1 : 0) ? accent : light;
        const a = k * w * 0.04, z = k * w * 0.96, t = h * (mono ? 0.6 : 0.84);
        poly(c, [[a, 0], [z, -w * 0.62], [z, t - w * 0.62], [a, t]]); c.fill();
      }
    });
  },
  palm(b) {
    const { c, unit, accent, ink, mono } = b, s = unit * 1.75, dark = mono ? accent : mix(accent, ink, 0.4);
    tile(b, s, s * 0.62, 0.5, (row, col) => {
      c.rotate((row & 1 ? 1 : -1) * 0.5 + ((((col % 3) + 3) % 3) - 1) * 0.16); c.translate(0, s * 0.3);
      pen(b, 0.024); c.strokeStyle = dark;
      c.beginPath(); c.moveTo(0, s * 0.12); c.quadraticCurveTo(s * 0.03, -s * 0.3, 0, -s * 0.62); c.stroke();
      for (let i = 0; i < 9; i++) for (const k of [-1, 1]) {
        const t = i / 8, L = s * (0.2 + 0.16 * Math.sin(Math.PI * (0.25 + t * 0.7)));
        c.save(); c.translate(s * 0.03 * 2 * t * (1 - t), -s * (0.02 + t * 0.58)); c.rotate(k * (1.25 - t * 0.95));
        c.fillStyle = k > 0 ? accent : dark;
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.09, -L * 0.45, k * L * 0.1, -L); c.quadraticCurveTo(-L * 0.09, -L * 0.45, 0, 0); c.fill();
        c.restore();
      }
    });
  },
} satisfies Partial<Record<Design["pattern"], (b: Brush) => void>>;
