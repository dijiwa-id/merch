import QRCode from "qrcode";
import { DRAW, FULL_BLEED, type Ctx, type Hole } from "./patterns.ts";
import { layout, type Box } from "./preflight.ts";
import { initialsOf, isHand, onlyInitials, type Design, type PrintArea, type Technique } from "./types.ts";

const family = (f: Design["font"]) => getComputedStyle(document.body).getPropertyValue(`--f-${f}`).trim() || (isHand(f) ? "cursive" : "Georgia, serif");
/** Aksara sambung dan huruf hias tipis hanya punya satu ketebalan. */
const weight = (f: Design["font"]) => (f === "dancing" || f === "caveat" || !(isHand(f) || f === "italiana" || f === "poiret") ? "600" : "400");

/** Kanvas tidak menunggu webfont. Hanya keluarga pertama yang dimuat: cadangan local() bisa menolak lebih dulu dan menghentikan penantian. */
export const loadFonts = (d: Pick<Design, "font">) => Promise.allSettled([[d.font, weight(d.font)] as const, ["mono", "500"] as const].map(([f, w]) => document.fonts.load(`${w} 40px ${family(f).split(",")[0]}`)));

type Mark = HTMLImageElement | HTMLCanvasElement;
const logos = new Map<string, Promise<Mark>>();
/** Logo dijiwa untuk mockup halaman depan: emblem di atas nama, atau berjajar untuk bidang yang sangat lebar. Diberi ruang kosong di sekelilingnya. */
export const BRAND = { stack: { id: "dijiwa-stack", width: 1400, height: 1080, ai: true }, wide: { id: "dijiwa-wide", width: 1900, height: 480, ai: true } };
const isBrand = (id: string) => id === BRAND.stack.id || id === BRAND.wide.id;
async function brand(id: string) {
  const img = new Image(), t = document.createElement("canvas"), c = t.getContext("2d")!;
  img.src = "/logo.svg";
  await img.decode();
  // logo.svg berukuran 3461 x 760: emblem di 762 satuan pertama, nama mulai 860.
  const part = (from: number, to: number, x: number, y: number, w: number) => {
    const s = w / (to - from);
    c.save(); c.beginPath(); c.rect(x, y, w, 760 * s); c.clip(); c.drawImage(img, x - from * s, y, 3461 * s, 760 * s); c.restore();
  };
  if (id === BRAND.wide.id) { Object.assign(t, { width: 1900, height: 480 }); part(0, 3461, 95, 52, 1710); }
  else { Object.assign(t, { width: 1400, height: 1080 }); part(0, 762, 425, 90, 550); part(860, 3461, 140, 690, 1120); }
  return t;
}

export const loadLogo = (d: Pick<Design, "logo">) => {
  if (!d.logo) return Promise.resolve(null);
  const id = d.logo.id;
  if (!logos.has(id)) {
    const file = async () => { const img = new Image(); img.src = `/api/v1/files/${id}`; await img.decode(); return img; };
    logos.set(id, (isBrand(id) ? brand(id) : file()).catch((e) => { logos.delete(id); throw e; }));
  }
  return logos.get(id)!;
};

/** Teknik satu nada: hanya bentuk yang berarti, bukan warna. */
export const isMono = (t: Technique) => t === "LASER_ENGRAVE" || t === "EMBOSS";

/** Motif utuh di dalam `r`, di luar `hole`. Tanpa `hole` seluruh bidang terisi. */
export function pattern(c: Ctx, d: Pick<Design, "pattern" | "ink" | "layout">, r: Box, unit: number, accent: string, mono: boolean, hole: Hole | null = null) {
  if (d.pattern === "none") return;
  c.save();
  c.fillStyle = c.strokeStyle = accent;
  DRAW[d.pattern]({ c, r, hole, band: d.layout === "band", unit, accent, ink: d.ink, mono });
  c.restore();
}

/** Mengisi bleed dengan cermin tepi gambar, supaya isi di dalam garis potong sama persis dengan pratinjau. */
function bleed(c: Ctx, b: number, w: number, h: number) {
  const flip = (sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, kx: number, ky: number) => {
    c.save(); c.setTransform(kx, 0, 0, ky, dx, dy); c.drawImage(c.canvas, sx, sy, sw, sh, 0, 0, sw, sh); c.restore();
  };
  flip(b, 0, b, h, b, 0, -1, 1); flip(w - 2 * b, 0, b, h, w, 0, -1, 1);
  flip(0, b, w, b, 0, b, 1, -1); flip(0, h - 2 * b, w, b, 0, h, 1, -1);
}

/** Garis tepi panel bingkai, diperkecil `inset` mm untuk garis kedua. */
function panelPath(c: Ctx, shape: Design["layout"], { x, y, w, h }: Box, radius: number, inset = 0) {
  x += inset; y += inset; w -= 2 * inset; h -= 2 * inset;
  if (shape === "medallion") { c.moveTo(x + w, y + h / 2); c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); }
  else if (shape === "arch") { const a = Math.min(w / 2, h * 0.38); c.moveTo(x, y + h); c.lineTo(x, y + a); c.ellipse(x + w / 2, y + a, w / 2, a, 0, Math.PI, Math.PI * 2); c.lineTo(x + w, y + h); c.closePath(); }
  else c.roundRect(x, y, w, h, radius);
}

type Options = { pxPerMm: number; technique: Technique; surface: string | null; bleed?: boolean; logo: Mark | null; tone?: string };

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
  const trim = { x: 0, y: 0, w: W, h: H };
  const unit = Math.min(W, H) / 5;
  const ornate = d.layout === "arch" || d.layout === "medallion", framed = d.layout === "frame" || ornate;

  if (d.pattern !== "none") {
    c.save();
    c.beginPath();
    if (d.layout === "band") {
      const top = l.panel.y + l.panel.h + unit * 0.15;
      pattern(c, d, { ...trim, y: top, h: H - top }, unit, accent, mono);
    } else {
      const holed = framed || d.layout === "plaque", { x, y, w: pw, h: ph } = l.panel, a = Math.min(pw / 2, ph * 0.38);
      const over = (px: number, py: number, dx: number, dy: number) => ((px - x - pw / 2) / dx) ** 2 + ((py - y - dy) / dy) ** 2 < 1;
      const hole: Hole | null = holed ? { box: l.panel, curved: ornate, inside: (px, py) =>
        d.layout === "medallion" ? over(px, py, pw / 2, ph / 2)
        : px > x && px < x + pw && py > y && py < y + ph && (d.layout !== "arch" || py > y + a || over(px, py, pw / 2, a)) } : null;
      if (framed) { c.rect(trim.x, trim.y, W, H); panelPath(c, d.layout, l.panel, unit * 0.12); c.clip("evenodd"); }
      if (d.layout === "center") c.globalAlpha = 0.16;
      pattern(c, d, trim, unit, accent, mono, hole);
    }
    c.restore();
    if (b && FULL_BLEED.includes(d.pattern)) bleed(c, Math.round(b * k), w, h);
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
      if (mono || isBrand(d.logo.id)) {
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
const tint = mono ? ink : d.layout === "plaque" || onlyInitials(d) ? d.ink : accent;
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      const size = Math.round(Math.min(m.w, m.h) * k);
      if (size > 0) c.drawImage(drawCrest(size, k, initialsOf(d), d.crest ?? "ring", d.font, tint), Math.round((cx + b) * k - size / 2), Math.round((cy + b) * k - size / 2));
      c.restore();
    }
  }
  if (!onlyInitials(d)) line(c, k, b, l.lines, l.main, d.font, ink);
  if (l.sub) line(c, k, b, d.sub, l.sub, "mono", ink, 0.12);
  if (l.qr && d.qr) qr(c, d.qr, l.qr, ink, mono, o.technique === "LASER_ENGRAVE" && !o.surface);
}

/** Teks digambar dalam piksel, bukan skala mm, karena ukuran huruf di bawah 1px dibulatkan sebagian browser. Ukuran dan posisi mengikuti bentuk hurufnya, termasuk ekor aksara sambung, jadi tidak ada yang keluar dari `box`. */
function line(c: Ctx, k: number, b: number, text: string | string[], box: Box, font: Design["font"], fill: string, tracking = 0) {
  const rows = [text].flat().map((s) => s.trim()).filter(Boolean);
  if (!rows.length) return;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = fill; c.textAlign = "left"; c.textBaseline = "alphabetic"; c.textRendering = "geometricPrecision"; // metrik tidak dibulatkan ke piksel
  const ink = (size: number) => {
    c.font = `${font === "mono" && tracking ? "500" : weight(font)} ${size}px ${family(font)}`; c.letterSpacing = `${size * tracking}px`;
    const m = rows.map((s) => c.measureText(s)), up = Math.max(...m.map((x) => x.actualBoundingBoxAscent)), down = Math.max(...m.map((x) => x.actualBoundingBoxDescent));
    return { rows: m.map((x) => ({ left: x.actualBoundingBoxLeft, w: x.actualBoundingBoxLeft + x.actualBoundingBoxRight })), w: Math.max(...m.map((x) => x.actualBoundingBoxLeft + x.actualBoundingBoxRight)), up, h: up + down };
  };
  // Semua baris memakai ukuran yang sama; ekor baris atas berjarak dari pucuk baris bawah.
  const slot = (box.h * k) / rows.length, free = slot * (rows.length > 1 ? 0.93 : 1), probe = ink(200), m = ink(Math.min(slot, (200 * box.w * k) / probe.w, (200 * free) / probe.h) * 0.995);
  rows.forEach((s, i) => c.fillText(s, (box.x + box.w / 2 + b) * k - m.rows[i]!.w / 2 + m.rows[i]!.left, (box.y + b) * k + slot * (i + 0.5) - m.h / 2 + m.up));
  c.restore();
}

/** Monogram dalam persegi `size` piksel. Digambar di kanvas sendiri supaya bagian yang dilubangi tidak menembus motif di bawahnya. */
export function drawCrest(size: number, k: number, letters: string, kind: NonNullable<Design["crest"]>, font: Design["font"], tint: string) {
  const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size }), c = canvas.getContext("2d")!;
  const R = size / 2, pair = letters.length === 2, thin = 0.1 * k;
  const pen = (w: number) => { c.lineWidth = Math.max(w * R, thin); };
  const circle = (q: number) => { c.beginPath(); c.arc(0, 0, q * R, 0, Math.PI * 2); };
  const put = (s: string, x: number, y: number, w: number, h: number, fill = tint, f = font) => line(c, 1, 0, s, { x: R + (x - w / 2) * R, y: R + (y - h / 2) * R, w: w * R, h: h * R }, f, fill);
  c.translate(R, R);
  c.strokeStyle = c.fillStyle = tint;
  if (kind === "ring") { pen(0.05); circle(0.95); c.stroke(); pen(0.023); circle(0.84); c.stroke(); put(letters, 0, 0, 1.2, 0.86); }
  else if (kind === "wreath") {
    // Dua ranting dari bawah, terbuka di atas.
    for (const side of [-1, 1]) {
      pen(0.02); c.beginPath(); c.arc(0, 0, R * 0.8, Math.PI / 2, Math.PI / 2 - side * 2.5, side > 0); c.stroke();
      for (let i = 0; i < 11; i++) for (const out of [-1, 1]) {
        const a = Math.PI / 2 - side * (0.16 + i * 0.225), L = R * (0.235 - i * 0.006);
        c.save(); c.translate(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8); c.rotate(a - side * Math.PI / 2 + side * out * 0.72 + Math.PI / 2);
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.3, -L * 0.5, 0, -L); c.quadraticCurveTo(-L * 0.3, -L * 0.5, 0, 0); c.fill(); c.restore();
      }
    }
    if (pair) { put(letters[0]!, -0.3, 0, 0.46, 0.62); put(letters[1]!, 0.3, 0, 0.46, 0.62); put("&", 0, 0.05, 0.16, 0.2); } else put(letters, 0, 0, 1, 0.62);
  } else if (kind === "line") {
    if (pair) { put(letters[0]!, -0.5, 0, 0.8, 1.2); put(letters[1]!, 0.5, 0, 0.8, 1.2); pen(0.025); c.beginPath(); c.moveTo(0, -R * 0.85); c.lineTo(0, R * 0.85); c.stroke(); } else put(letters, 0, 0, 1.9, 1.2);
  } else if (kind === "entwined") {
    if (pair) {
      put(letters[0]!, -0.26, -0.2, 1.3, 1.45);
      // Huruf kedua menyilang di atas yang pertama, dipisah celah tipis.
      const over = document.createElement("canvas"); over.width = over.height = size;
      line(over.getContext("2d")!, 1, 0, letters[1]!, { x: R * 0.61, y: R * 0.48, w: R * 1.3, h: R * 1.45 }, font, tint);
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "destination-out";
      for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, g = Math.max(R * 0.035, thin); c.drawImage(over, Math.cos(a) * g, Math.sin(a) * g); }
      c.globalCompositeOperation = "source-over"; c.drawImage(over, 0, 0); c.restore();
    } else put(letters, 0, 0, 1.9, 1.5);
  } else if (kind === "diamond") {
    const diamond = (q: number) => { c.beginPath(); c.moveTo(0, -q * R); c.lineTo(q * R, 0); c.lineTo(0, q * R); c.lineTo(-q * R, 0); c.closePath(); };
    pen(0.04); diamond(0.95); c.stroke(); pen(0.02); diamond(0.84); c.stroke(); put(letters, 0, 0, 0.92, 0.6);
  } else {
    // Segel lilin: tepi bergelombang, huruf dilubangi sampai warna bahan terlihat.
    c.beginPath(); for (let i = 0; i <= 180; i++) { const a = (i * Math.PI) / 90, q = R * (0.93 + 0.045 * Math.cos(a * 18)); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill();
    c.globalCompositeOperation = "destination-out";
    pen(0.028); circle(0.79); c.stroke(); put(letters, 0, 0, 1.12, 0.8);
  }
  return canvas;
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

const toBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((ok, no) => canvas.toBlob((blob) => (blob ? ok(blob) : no(new Error("Gambar gagal dibuat."))), "image/png"));

/** Berkas cetak skala 1:1 dengan bleed. Teknik satu nada menghasilkan masker hitam. */
export async function printFile(d: Design, area: PrintArea, technique: Technique, surface: string | null) {
  await loadFonts(d);
  const canvas = document.createElement("canvas");
  drawArtwork(canvas, d, area, { pxPerMm: area.min_dpi / 25.4, technique, surface, bleed: true, logo: await loadLogo(d) });
  return toBlob(canvas);
}
