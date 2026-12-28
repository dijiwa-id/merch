import QRCode from "qrcode";
import { layout, type Box } from "./preflight.ts";
import { FONTS, type Design, type PrintArea, type Technique } from "./types.ts";

const FALLBACK = { serif: "Georgia, serif", sans: "system-ui, sans-serif", mono: "monospace", script: "cursive", roman: "Georgia, serif" };
const family = (f: Design["font"]) => getComputedStyle(document.body).getPropertyValue(`--f-${f}`).trim() || FALLBACK[f];

/** Kanvas tidak menunggu webfont. Hanya keluarga pertama yang dimuat: cadangan local() bisa menolak lebih dulu dan menghentikan penantian. */
export const loadFonts = () => Promise.allSettled(FONTS.map((f) => document.fonts.load(`600 40px ${family(f).split(",")[0]}`)));

const logos = new Map<string, Promise<HTMLImageElement>>();
export const loadLogo = (d: Design) => {
  if (!d.logo) return Promise.resolve(null);
  const id = d.logo.id;
  if (!logos.has(id)) {
    const img = new Image();
    img.src = `/api/v1/files/${id}`;
    logos.set(id, img.decode().then(() => img, (e) => { logos.delete(id); throw e; }));
  }
  return logos.get(id)!;
};

/** Teknik satu nada: hanya bentuk yang berarti, bukan warna. */
export const isMono = (t: Technique) => t === "LASER_ENGRAVE" || t === "EMBOSS";

const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const mix = (a: string, b: string, k: number) =>
  "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");

type Ctx = CanvasRenderingContext2D;

export function pattern(c: Ctx, d: Pick<Design, "pattern" | "ink" | "layout">, r: Box, unit: number, accent: string, mono: boolean) {
  const rnd = random(7);
  c.save();
  c.fillStyle = c.strokeStyle = accent;
  c.lineWidth = unit * 0.045;
  if (d.pattern === "deco") {
    const s = unit * 0.9;
    for (let row = 0, y = r.y; y < r.y + r.h + s; y += s / 2, row++)
      for (let x = r.x - s; x < r.x + r.w + s; x += s) {
        const cx = x + (row % 2 ? s / 2 : 0);
        c.save();
        c.beginPath(); c.arc(cx, y, s / 2, Math.PI, 0); c.clip();
        c.clearRect(cx - s / 2, y - s / 2, s, s / 2);
        for (const k of [0.5, 0.36, 0.22]) { c.beginPath(); c.arc(cx, y, s * k - c.lineWidth / 2, Math.PI, 0); c.stroke(); }
        c.restore();
      }
  } else if (d.pattern === "facet") {
    const nx = Math.max(3, Math.round(r.w / (unit * 1.1))), ny = Math.max(2, Math.round(r.h / (unit * 1.1)));
    const pts = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => {
      const edge = i === 0 || i === nx || j === 0 || j === ny;
      const jit = () => (edge ? 0 : (rnd() - 0.5) * 0.7);
      return [r.x + ((i + jit()) * r.w) / nx, r.y + ((j + jit()) * r.h) / ny] as const;
    }));
    const shades = [accent, mix(accent, "#ffffff", 0.35), mix(accent, "#000000", 0.25), mix(accent, d.ink, 0.5), mix(accent, "#ffffff", 0.6)];
    c.lineJoin = "round";
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const [a, b, e, f] = [pts[j]![i]!, pts[j]![i + 1]!, pts[j + 1]![i + 1]!, pts[j + 1]![i]!];
      for (const tri of rnd() < 0.5 ? [[a, b, e], [a, e, f]] : [[a, b, f], [b, e, f]]) {
        // Tepi atas pita sengaja bergerigi.
        if (d.layout === "band" && j === 0 && rnd() < 0.45) continue;
        c.beginPath(); tri.forEach((p, n) => c[n ? "lineTo" : "moveTo"](p![0], p![1])); c.closePath();
        if (!mono) { c.fillStyle = c.strokeStyle = shades[Math.floor(rnd() * shades.length)]!; c.lineWidth = unit * 0.01; c.fill(); }
        c.stroke();
      }
    }
  } else if (d.pattern === "botanical") {
    const sprig = (x: number, y: number, angle: number, len: number) => {
      c.save(); c.translate(x, y); c.rotate(angle);
      const bend = (rnd() - 0.5) * len * 0.25;
      c.lineWidth = unit * 0.035;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(bend, -len / 2, 0, -len); c.stroke();
      const n = 7;
      for (let i = 1; i <= n; i++) for (const side of [-1, 1]) {
        const t = i / (n + 0.5), px = 2 * t * (1 - t) * bend, L = unit * 0.42 * (1.15 - t * 0.7);
        c.save(); c.translate(px, -len * t); c.rotate(side * (0.95 - t * 0.35));
        c.globalAlpha = mono ? 1 : 0.65 + rnd() * 0.35;
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.34, -L * 0.5, 0, -L); c.quadraticCurveTo(-L * 0.34, -L * 0.5, 0, 0); c.fill();
        c.restore();
      }
      c.restore();
    };
    if (d.layout === "band") {
      const n = Math.ceil(r.w / (unit * 0.62));
      for (let i = 0; i <= n; i++) sprig(r.x + (i * r.w) / n, r.y + r.h, (rnd() - 0.5) * 0.5, r.h * (0.6 + rnd() * 0.38));
    } else for (let y = r.y; y < r.y + r.h + unit; y += unit * 1.15) for (let x = r.x; x < r.x + r.w + unit; x += unit * 1.05) sprig(x + rnd() * unit * 0.3, y + rnd() * unit * 0.3, rnd() * Math.PI * 2, unit * 1.1);
  } else if (d.pattern === "kawung") {
    const s = unit * 0.95;
    for (let y = r.y - s / 2; y < r.y + r.h + s; y += s) for (let x = r.x - s / 2; x < r.x + r.w + s; x += s) {
      for (let k = 0; k < 4; k++) {
        c.save(); c.translate(x, y); c.rotate(Math.PI / 4 + (k * Math.PI) / 2);
        c.beginPath(); c.ellipse(s * 0.35, 0, s * 0.27, s * 0.145, 0, 0, Math.PI * 2);
        c.ellipse(s * 0.35, 0, s * 0.13, s * 0.03, 0, 0, Math.PI * 2, true); c.fill("evenodd");
        c.restore();
      }
      c.beginPath(); c.arc(x, y, s * 0.05, 0, Math.PI * 2); c.arc(x + s / 2, y, s * 0.045, 0, Math.PI * 2); c.fill();
    }
  } else if (d.pattern === "floral") {
    const petal = (L: number, w: number) => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-w, -L * 0.35, -w * 0.95, -L * 1.02, -w * 0.12, -L * 0.93); c.quadraticCurveTo(0, -L * 0.86, w * 0.12, -L * 0.93); c.bezierCurveTo(w * 0.95, -L * 1.02, w, -L * 0.35, 0, 0); };
    // Satu nada: isi dikosongkan dulu supaya garis di belakang tidak menembus kelopak.
    const paint = (fill: string) => {
      if (mono) { c.save(); c.globalCompositeOperation = "destination-out"; c.fill(); c.restore(); } else { c.fillStyle = fill; c.fill(); }
      c.strokeStyle = mono ? accent : mix(accent, "#000000", 0.28); c.lineWidth = unit * (mono ? 0.028 : 0.014); c.stroke();
    };
    const leaf = mix(accent, d.ink, 0.55);
    const flower = (x: number, y: number, R: number, turn: number) => {
      c.save(); c.translate(x, y); c.rotate(turn);
      for (let i = 0; i < 3; i++) { c.save(); c.rotate(0.5 + i * 2.1); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(R * 0.5, -R * 0.95, 0, -R * 1.5); c.quadraticCurveTo(-R * 0.42, -R * 0.9, 0, 0); paint(leaf); c.beginPath(); c.moveTo(0, -R * 0.8); c.lineTo(0, -R * 1.36); c.stroke(); c.restore(); }
      for (const [n, k, light] of [[7, 1, 0.12], [6, 0.72, 0.34], [5, 0.45, 0.55]] as const)
        for (let i = 0; i < n; i++) { c.save(); c.rotate((i * Math.PI * 2) / n + k * 2); petal(R * k, R * k * 0.62); paint(mix(accent, "#ffffff", light)); c.restore(); }
      c.beginPath(); c.arc(0, 0, R * 0.13, 0, Math.PI * 2); paint(mix(accent, d.ink, 0.5));
      c.restore();
    };
    const s = unit * 1.12;
    for (let row = 0, y = r.y; y < r.y + r.h + s; y += s * 0.86, row++) for (let x = r.x - (row % 2 ? s / 2 : 0); x < r.x + r.w + s; x += s)
      flower(x + (rnd() - 0.5) * s * 0.2, y + (rnd() - 0.5) * s * 0.2, unit * (0.34 + rnd() * 0.16), rnd() * 6.3);
  } else if (d.pattern === "arabesque") {
    const s = unit * 1.05;
    const star = (R: number, k: number) => { c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, q = i % 2 ? R * k : R; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); };
    c.lineJoin = "miter";
    for (let y = r.y - s / 2; y < r.y + r.h + s; y += s) for (let x = r.x - s / 2; x < r.x + r.w + s; x += s) {
      c.save(); c.translate(x, y);
      c.lineWidth = unit * 0.04; star(s * 0.5, 0.765); c.stroke();
      c.lineWidth = unit * 0.02; star(s * 0.41, 0.765); c.stroke();
      star(s * 0.24, 0.5); c.fill();
      c.translate(s / 2, s / 2); c.lineWidth = unit * 0.02;
      for (const q of [0.2, 0.13]) { c.beginPath(); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; c.lineTo(Math.cos(a) * s * q, Math.sin(a) * s * q); } c.closePath(); q === 0.2 ? c.stroke() : c.fill(); }
      c.restore();
    }
  } else if (d.pattern === "celestial") {
    const spark = (x: number, y: number, R: number) => { c.beginPath(); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; c[i ? "lineTo" : "moveTo"](x + Math.cos(a) * R, y + Math.sin(a) * R); c.quadraticCurveTo(x, y, x + Math.cos(a + Math.PI / 2) * R, y + Math.sin(a + Math.PI / 2) * R); } c.fill(); };
    const s = unit * 0.78;
    let n = 0, last: [number, number] | null = null;
    for (let y = r.y + s * 0.3; y < r.y + r.h + s / 2; y += s) for (let x = r.x + s * 0.3; x < r.x + r.w + s / 2; x += s, n++) {
      const px = x + (rnd() - 0.5) * s * 0.55, py = y + (rnd() - 0.5) * s * 0.55, kind = n % 9;
      if (kind === 4) {
        const R = unit * 0.27;
        c.beginPath(); c.arc(px, py, R, 0.6, Math.PI * 2 - 0.6); c.arc(px + R * 0.42, py, R * 0.7, Math.PI * 2 - 0.92, 0.92, true); c.closePath(); c.fill();
      } else if (kind === 1 || kind === 6) spark(px, py, unit * (0.2 + rnd() * 0.16));
      else { c.beginPath(); c.arc(px, py, unit * (0.025 + rnd() * 0.035), 0, Math.PI * 2); c.fill(); }
      if (last && kind > 6) { c.lineWidth = unit * 0.014; c.beginPath(); c.moveTo(...last); c.lineTo(px, py); c.stroke(); }
      last = x + s < r.x + r.w ? [px, py] : null;
    }
  } else if (d.pattern === "sunburst") {
    const cx = r.x + r.w / 2, cy = d.layout === "band" ? r.y + r.h : r.y + r.h / 2, R = Math.hypot(r.w, r.h), n = 48;
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n;
      if (!mono) c.fillStyle = [accent, mix(accent, "#ffffff", 0.35), mix(accent, d.ink, 0.45)][i % 3]!;
      c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, a, a + (Math.PI / n) * (mono ? 0.8 : 1.15)); c.closePath(); c.fill();
    }
  } else if (d.pattern === "mendung") {
    // Megamendung: awan bertingkat dengan ekor meruncing, dari garis luar ke dalam.
    const cloud = () => { c.beginPath(); c.moveTo(-1.25, 0.34); c.bezierCurveTo(-0.95, 0.3, -0.9, 0.12, -0.72, 0.08); c.bezierCurveTo(-0.86, -0.3, -0.42, -0.46, -0.27, -0.24); c.bezierCurveTo(-0.2, -0.68, 0.4, -0.66, 0.4, -0.22); c.bezierCurveTo(0.62, -0.42, 0.95, -0.2, 0.8, 0.08); c.bezierCurveTo(0.98, 0.12, 1.0, 0.3, 1.25, 0.34); c.bezierCurveTo(0.9, 0.5, 0.62, 0.42, 0.5, 0.3); c.bezierCurveTo(0.3, 0.52, -0.1, 0.5, -0.2, 0.3); c.bezierCurveTo(-0.5, 0.5, -0.85, 0.5, -1.25, 0.34); c.closePath(); };
    const sx = unit * 1.75, sy = unit * 0.72;
    for (let row = 0, y = r.y; y < r.y + r.h + sy; y += sy, row++) for (let x = r.x - (row % 2 ? sx / 2 : 0); x < r.x + r.w + sx; x += sx)
      for (const [i, k] of [1, 0.8, 0.6, 0.4].entries()) {
        c.save(); c.translate(x, y); c.scale(unit * 0.72 * k * (row % 2 ? -1 : 1), unit * 0.72 * k); cloud();
        if (mono) { c.globalCompositeOperation = "destination-out"; c.fill(); c.globalCompositeOperation = "source-over"; if (i === 3) c.fill(); }
        else { c.fillStyle = mix(accent, i % 2 ? "#ffffff" : d.ink, [0, 0.55, 0.12, 0.8][i]!); c.fill(); }
        c.restore();
        if (mono) { c.lineWidth = unit * 0.03; c.save(); c.translate(x, y); c.scale(unit * 0.72 * k * (row % 2 ? -1 : 1), unit * 0.72 * k); cloud(); c.restore(); c.stroke(); }
      }
  } else if (d.pattern === "terrazzo") {
    const shades = [accent, mix(accent, "#ffffff", 0.45), mix(accent, d.ink, 0.6), mix(accent, "#000000", 0.2)], s = unit * 0.5;
    for (let y = r.y; y < r.y + r.h + s; y += s) for (let x = r.x; x < r.x + r.w + s; x += s) {
      const n = 4 + Math.floor(rnd() * 3), R = s * (0.16 + rnd() * 0.3), px = x + (rnd() - 0.5) * s * 0.5, py = y + (rnd() - 0.5) * s * 0.5, turn = rnd() * 6;
      if (!mono) c.fillStyle = shades[Math.floor(rnd() * shades.length)]!;
      c.beginPath(); for (let i = 0; i < n; i++) { const a = turn + (i * Math.PI * 2) / n, q = R * (0.6 + rnd() * 0.5); c.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q); } c.closePath(); c.fill();
    }
  }
  c.restore();
}

/** Garis tepi panel bingkai, diperkecil `inset` mm untuk garis kedua. */
function panelPath(c: Ctx, shape: Design["layout"], { x, y, w, h }: Box, radius: number, inset = 0) {
  x += inset; y += inset; w -= 2 * inset; h -= 2 * inset;
  if (shape === "medallion") { c.moveTo(x + w, y + h / 2); c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); }
  else if (shape === "arch") { const a = Math.min(w / 2, h * 0.38); c.moveTo(x, y + h); c.lineTo(x, y + a); c.ellipse(x + w / 2, y + a, w / 2, a, 0, Math.PI, Math.PI * 2); c.lineTo(x + w, y + h); c.closePath(); }
  else c.roundRect(x, y, w, h, radius);
}

export const initials = (s: string) => s.split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

type Options = { pxPerMm: number; technique: Technique; surface: string | null; bleed?: boolean; logo: HTMLImageElement | null; tone?: string };

/** Menggambar desain ke kanvas transparan. Jalur yang sama dipakai tekstur 3D, pratinjau, dan berkas cetak. */
export function drawArtwork(canvas: HTMLCanvasElement, d: Design, area: PrintArea, o: Options) {
  const b = o.bleed ? area.bleed_mm : 0, k = o.pxPerMm;
  const W = area.width_mm, H = area.height_mm;
  const w = Math.round((W + 2 * b) * k), h = Math.round((H + 2 * b) * k);
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  const c = canvas.getContext("2d")!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, w, h);
  c.setTransform(k, 0, 0, k, b * k, b * k);

  const mono = isMono(o.technique);
  const ink = mono ? (o.tone ?? "#000000") : d.ink;
  const accent = mono ? ink : d.accent;
  const l = layout(d, area);
  const all = { x: -b, y: -b, w: W + 2 * b, h: H + 2 * b };
  const unit = Math.min(W, H) / 5;
  const ornate = d.layout === "arch" || d.layout === "medallion", framed = d.layout === "frame" || ornate;

  if (d.pattern !== "none") {
    c.save();
    c.beginPath();
    if (d.layout === "band") {
      const top = l.panel.y + l.panel.h + unit * 0.15;
      const band = { ...all, y: top, h: all.y + all.h - top };
      c.rect(band.x, band.y, band.w, band.h); c.clip();
      pattern(c, d, band, unit, accent, mono);
    } else {
      if (framed) {
        c.rect(all.x, all.y, all.w, all.h); panelPath(c, d.layout, l.panel, unit * 0.12); c.clip("evenodd");
      } else { c.rect(all.x, all.y, all.w, all.h); c.clip(); }
      if (d.layout === "center") c.globalAlpha = 0.16;
      pattern(c, d, all, unit, accent, mono);
    }
    c.restore();
  }
  if (ornate || (framed && d.pattern !== "none")) {
    c.strokeStyle = c.fillStyle = accent; c.lineWidth = unit * 0.05;
    c.beginPath(); panelPath(c, d.layout, l.panel, unit * 0.12); c.stroke();
  }
  if (ornate) {
    const { x, y, w, h: ph } = l.panel, cx = x + w / 2;
    c.lineWidth = unit * 0.018; c.beginPath(); panelPath(c, d.layout, l.panel, 0, unit * 0.2); c.stroke();
    const dot = (px: number, py: number, R: number) => { c.beginPath(); c.arc(px, py, R, 0, Math.PI * 2); c.fill(); };
    if (d.layout === "medallion") for (let i = 0; i < 60; i++) { const a = (i * Math.PI) / 30, q = unit * 0.11; dot(cx + Math.cos(a) * (w / 2 - q), y + ph / 2 + Math.sin(a) * (ph / 2 - q), unit * (i % 15 ? 0.02 : 0.045)); }
    else {
      const top = y + unit * 0.42, q = unit * 0.1;
      c.beginPath(); c.moveTo(cx, top - q); c.lineTo(cx + q * 0.62, top); c.lineTo(cx, top + q); c.lineTo(cx - q * 0.62, top); c.closePath(); c.fill();
      for (const s of [-1, 1]) { dot(cx + s * q * 1.5, top, q * 0.22); dot(cx + s * q * 2.3, top, q * 0.14); }
    }
  }
  if (d.layout === "plaque") {
    c.beginPath(); c.roundRect(l.panel.x, l.panel.y, l.panel.w, l.panel.h, unit * 0.15);
    if (mono) {
      c.globalCompositeOperation = "destination-out"; c.fill(); c.globalCompositeOperation = "source-over";
      c.strokeStyle = ink; c.lineWidth = unit * 0.06; c.stroke();
    } else { c.fillStyle = accent; c.fill(); }
  }

  if (l.mark) {
    const m = l.mark, cx = m.x + m.w / 2, cy = m.y + m.h / 2;
    if (o.logo && d.logo) {
      const s = Math.min(m.w / d.logo.width, m.h / d.logo.height), lw = d.logo.width * s, lh = d.logo.height * s;
      if (mono) {
        // Logo menjadi siluet satu nada; piksel terang dianggap latar.
        const t = document.createElement("canvas");
        t.width = d.logo.width; t.height = d.logo.height;
        const tc = t.getContext("2d")!;
        tc.drawImage(o.logo, 0, 0);
        const px = tc.getImageData(0, 0, t.width, t.height);
        const [r, g, bl] = [1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16)) as [number, number, number];
        for (let i = 0; i < px.data.length; i += 4) {
          const lum = (px.data[i]! * 0.3 + px.data[i + 1]! * 0.59 + px.data[i + 2]! * 0.11) / 255;
          px.data[i + 3] = px.data[i + 3]! * Math.min(1, Math.max(0, (0.95 - lum) * 4));
          px.data[i] = r; px.data[i + 1] = g; px.data[i + 2] = bl;
        }
        tc.putImageData(px, 0, 0);
        c.drawImage(t, cx - lw / 2, cy - lh / 2, lw, lh);
      } else c.drawImage(o.logo, cx - lw / 2, cy - lh / 2, lw, lh);
    } else {
      const r = Math.min(m.w, m.h) * 0.46;
      c.strokeStyle = mono ? ink : d.layout === "plaque" ? d.ink : accent; c.lineWidth = r * 0.055;
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
      c.lineWidth = r * 0.025; c.beginPath(); c.arc(cx, cy, r * 0.87, 0, Math.PI * 2); c.stroke();
      line(c, k, b, initials(d.main), { x: cx - r * 0.7, y: cy - r * 0.42, w: r * 1.4, h: r * 0.84 }, `600`, "serif", c.strokeStyle as string);
    }
  }
  line(c, k, b, d.main, l.main, d.font === "script" ? "400" : "600", d.font, ink);
  if (l.sub) line(c, k, b, d.sub, l.sub, "500", "mono", ink, 0.12);
  if (l.qr && d.qr) qr(c, d.qr, l.qr, ink, mono, o.technique === "LASER_ENGRAVE" && !o.surface);
}

/** Teks digambar dalam piksel, bukan skala mm, karena ukuran huruf di bawah 1px dibulatkan sebagian browser. */
function line(c: Ctx, k: number, b: number, s: string, box: Box, weight: string, font: Design["font"], fill: string, tracking = 0) {
  if (!s) return;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  const set = (size: number) => { c.font = `${weight} ${size}px ${family(font)}`; c.letterSpacing = `${size * tracking}px`; };
  let size = box.h * k;
  set(size);
  const width = c.measureText(s).width;
  if (width > box.w * k) set((size *= (box.w * k) / width));
  c.fillStyle = fill; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText(s, (box.x + box.w / 2 + b) * k + (size * tracking) / 2, (box.y + box.h / 2 + b) * k);
  c.restore();
}

function qr(c: Ctx, text: string, box: Box, ink: string, mono: boolean, invert: boolean) {
  let m;
  try { m = QRCode.create(text, { errorCorrectionLevel: "M" }).modules; } catch { return; }
  const s = box.w / (m.size + 8);
  if (!mono || invert) { c.fillStyle = mono ? ink : "#ffffff"; c.fillRect(box.x, box.y, box.w, box.h); }
  c.save();
  if (invert) c.globalCompositeOperation = "destination-out";
  c.fillStyle = mono ? ink : "#111111";
  for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(y, x)) c.fillRect(box.x + (x + 4) * s, box.y + (y + 4) * s, s * 1.02, s * 1.02);
  c.restore();
}

export const toBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((ok, no) => canvas.toBlob((blob) => (blob ? ok(blob) : no(new Error("Gambar gagal dibuat."))), "image/png"));

/** Berkas cetak skala 1:1 dengan bleed. Teknik satu nada menghasilkan masker hitam. */
export async function printFile(d: Design, area: PrintArea, technique: Technique, surface: string | null) {
  await loadFonts();
  const canvas = document.createElement("canvas");
  drawArtwork(canvas, d, area, { pxPerMm: area.min_dpi / 25.4, technique, surface, bleed: true, logo: await loadLogo(d) });
  return toBlob(canvas);
}
