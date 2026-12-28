import { TECHNIQUE_LABEL, isHand, onlyInitials, type Design, type Preflight, type PrintArea, type Technique } from "./types.ts";

export type Box = { x: number; y: number; w: number; h: number };
export type Layout = { safe: Box; panel: Box; mark: Box | null; main: Box; /** Baris teks utama; dua baris bila hurufnya jadi jauh lebih besar. `main.h` memuat semua baris. */ lines: string[]; sub: Box | null; qr: Box | null };

/** Lebar terukur per em: kapital, huruf kecil, spasi, angka. Diukur dari berkas hurufnya; server tidak punya kanvas. */
const WIDTH: Record<Design["font"], readonly [number, number, number, number]> = {
  script: [0.94, 0.31, 0.17, 0.39],
  allura: [0.67, 0.37, 0.22, 0.49],
  alexbrush: [0.84, 0.36, 0.20, 0.57],
  pinyon: [0.70, 0.38, 0.24, 0.57],
  parisienne: [0.94, 0.38, 0.29, 0.64],
  dancing: [0.63, 0.40, 0.26, 0.53],
  sacramento: [0.98, 0.33, 0.22, 0.67],
  delafield: [0.65, 0.28, 0.20, 0.55],
  caveat: [0.52, 0.37, 0.24, 0.45],
  serif: [0.66, 0.43, 0.23, 0.43],
  playfair: [0.68, 0.51, 0.24, 0.50],
  italiana: [0.60, 0.47, 0.30, 0.46],
  roman: [0.72, 0.63, 0.25, 0.56],
  poiret: [0.60, 0.46, 0.35, 0.58],
  sans: [0.69, 0.54, 0.17, 0.60],
  mono: [0.60, 0.60, 0.60, 0.60],
};
/** Bagian ukuran font yang benar-benar terbaca: aksara sambung punya huruf kecil yang jauh lebih pendek dan ekor yang panjang. */
const LEGIBLE: Partial<Record<Design["font"], number>> = { script: 0.6, allura: 0.65, alexbrush: 0.8, pinyon: 0.62, parisienne: 0.65, dancing: 0.74, sacramento: 0.53, delafield: 0.4, caveat: 0.78 };
const widthOf = (s: string, font: Design["font"], tracking = 0) => {
  const [cap, low, space, digit] = WIDTH[font];
  return [...s].reduce((n, ch) => n + tracking + (ch === " " ? space : /\d/.test(ch) ? digit : ch === ch.toLowerCase() && ch !== "&" ? low : cap), 0) * 1.04;
};
const MM_TO_PT = 2.835;

/** Memecah nama jadi dua baris: "Raka &" dan "Dinda", atau di spasi yang paling dekat ke tengah. */
function split(s: string): [string, string] | null {
  const and = s.match(/^(.+\s(?:&|\+|dan|and))\s+(.+)$/i);
  if (and) return [and[1]!, and[2]!];
  const gaps = [...s.matchAll(/\s+/g)].map((m) => m.index).sort((a, b) => Math.abs(a - s.length / 2) - Math.abs(b - s.length / 2));
  return gaps.length ? [s.slice(0, gaps[0]), s.slice(gaps[0]!).trim()] : null;
}

/** Tata letak dalam milimeter. Dipakai bersama oleh kanvas dan preflight, jadi skor selalu menilai gambar yang sama. */
export function layout(d: Design, area: PrintArea): Layout {
  const H = area.height_mm, W = area.focus_mm ?? area.width_mm, left = (area.width_mm - W) / 2;
  const pad = Math.max(2, Math.min(W, H) * 0.06);
  const safe = { x: left + pad, y: pad, w: W - 2 * pad, h: H - 2 * pad };
  const inset = d.pattern === "none" ? 0 : Math.min(W, H) * 0.12;
  // Benda melingkar sudah punya motif di kiri-kanan area fokus, jadi bingkai tidak perlu memakan lebar teks.
  const side = area.focus_mm ? 0 : inset;
  const panel =
    d.layout === "band" ? { ...safe, h: safe.h * 0.62 }
    : d.layout === "frame" || d.layout === "arch" || d.layout === "medallion" ? { x: safe.x + side, y: safe.y + inset, w: safe.w - 2 * side, h: safe.h - 2 * inset }
    : d.layout === "plaque" ? { x: left + W * 0.14, y: H * 0.16, w: W * 0.72, h: H * 0.68 }
    : safe;

  const art = !!d.logo?.ai, alone = art && !d.main.trim() && !d.sub.trim() && !d.qr;
  const hasMark = !alone && (d.logo !== null || d.monogram);
  // Jarak isi ke garis panel; tanpa ini nama panjang menempel di bingkai.
  const p = Math.min(panel.w, panel.h) * (d.layout === "plaque" ? 0.1 : d.layout === "frame" ? 0.08 : 0);
  // Lengkung dan medali menyempit di tepi, jadi isi diletakkan di persegi yang pasti muat di dalamnya.
  let box = d.layout === "arch" ? { x: panel.x + panel.w * 0.11, y: panel.y + panel.h * 0.2, w: panel.w * 0.78, h: panel.h * 0.7 }
    : d.layout === "medallion" ? { x: panel.x + panel.w * 0.11, y: panel.y + panel.h * 0.25, w: panel.w * 0.78, h: panel.h * 0.5 }
    : { x: panel.x + p, y: panel.y + p, w: panel.w - 2 * p, h: panel.h - 2 * p };
  let mark: Box | null = alone ? box : null;
  let qr: Box | null = null;

  const solo = onlyInitials(d);
  if (solo) {
    // Monogram menjadi tokoh utama; subteks di bawahnya.
    const m = Math.min(box.h * (d.sub ? 0.7 : 1), box.w);
    if (d.qr) {
      const s = Math.min(box.h, box.w * 0.28);
      qr = { x: box.x + box.w - s, y: box.y + (box.h - s) / 2, w: s, h: s };
      box = { ...box, w: box.w - s * 1.1 };
    }
    const side = Math.min(m, box.w), rest = d.sub ? Math.min(box.h - side, side * 0.42) : 0, y = box.y + (box.h - side - rest) / 2;
    mark = { x: box.x, y, w: box.w, h: side };
    box = { ...box, y: y + side + rest * 0.3, h: rest * 0.7 };
  } else if (box.w / box.h > 1.5) {
    // Area lebar: tanda di kiri, QR di kanan.
    const sq = Math.min(box.h, box.w * 0.28);
    const gap = box.w * 0.04;
    if (hasMark) {
      const m = art ? Math.min(box.h, box.w * 0.4) : sq;
      mark = { x: box.x, y: box.y + (box.h - m) / 2, w: m, h: m };
      box = { ...box, x: box.x + m + gap, w: box.w - m - gap };
    }
    if (d.qr) {
      qr = { x: box.x + box.w - sq, y: box.y + (box.h - sq) / 2, w: sq, h: sq };
      box = { ...box, w: box.w - sq - gap };
    }
  } else {
    // Di area tinggi, tanda dan nama tetap satu kelompok, tidak tercerai ke ujung-ujung.
    const h = Math.min(box.h, box.w * 1.3);
    box = { ...box, y: box.y + (box.h - h) / 2, h };
    const gap = box.h * 0.05;
    if (hasMark) {
      const m = Math.min(box.h * (art ? 0.58 : 0.36), box.w * (art ? 1 : 0.6));
      mark = { x: box.x, y: box.y, w: box.w, h: m };
      box = { ...box, y: box.y + m + gap, h: box.h - m - gap };
    }
    if (d.qr) {
      const s = Math.min(box.h * 0.42, box.w * 0.4);
      qr = { x: box.x + (box.w - s) / 2, y: box.y + box.h - s, w: s, h: s };
      box = { ...box, h: box.h - s - gap };
    }
  }

  const fit = (text: string, font: Design["font"], maxH: number, tracking = 0) => Math.min(maxH, box.w / Math.max(widthOf(text.trim(), font, tracking), 1.5));
  if (solo) return { safe, panel, mark, qr, lines: [], main: { ...box, h: 0 }, sub: d.sub ? { ...box, h: fit(d.sub, "mono", box.h, 0.12) } : null };
  const one = fit(d.main, d.font, box.h * (d.sub ? 0.52 : 0.8)), pair = split(d.main.trim());
  const two = pair ? Math.min(...pair.map((s) => fit(s, d.font, box.h * (d.sub ? 0.31 : 0.45)))) : 0;
  const lines = pair && two > one * 1.25 ? pair : [d.main.trim()], size = lines.length > 1 ? two : one, mainH = size * lines.length;
  const subH = d.sub ? Math.min(fit(d.sub, "mono", box.h * 0.3, 0.12), size * 0.5) : 0;
  const gap = d.sub ? size * 0.4 : 0;
  const top = box.y + (box.h - mainH - gap - subH) / 2;
  return {
    safe, panel, mark, qr, lines,
    main: { x: box.x, y: top, w: box.w, h: mainH },
    sub: d.sub ? { x: box.x, y: top + mainH + gap, w: box.w, h: subH } : null,
  };
}

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

/** Jumlah modul QR untuk teks byte pada koreksi M, versi 1-10. Kosong berarti terlalu panjang. */
const qrModules = (text: string) => {
  const v = [14, 26, 42, 62, 84, 106, 122, 152, 180, 213].findIndex((cap) => new TextEncoder().encode(text).length <= cap);
  return v < 0 ? null : 21 + v * 4;
};

export function preflight(d: Design, area: PrintArea, technique: Technique, surface: string | null): Preflight {
  const flags: Preflight["flags"] = [];
  let score = 100;
  const hit = (points: number, level: "error" | "warn", message: string) => { score -= points; flags.push({ level, message }); };
  const l = layout(d, area);

  if (!d.main.trim() && !d.logo) hit(50, "error", "Isi teks utama atau unggah logo.");

  const minPt = technique === "EMBROIDERY" ? 11 : 6;
  // Huruf kecil pada aksara sambung hanya sepertiga ukuran font.
  const smallest = Math.min(onlyInitials(d) ? Math.min(l.mark!.w, l.mark!.h) * 0.3 : d.main.trim() ? (l.main.h / l.lines.length) * (LEGIBLE[d.font] ?? 1) : Infinity, l.sub?.h ?? Infinity) * MM_TO_PT;
  if (smallest < minPt) hit(25, "error", `Teks terkecil hanya ${smallest.toFixed(1)} pt. Persingkat teks atau pilih tata letak lain.`);
  else if (smallest < minPt * 1.3) hit(8, "warn", "Teks kecil mendekati batas keterbacaan.");

  // Grafir dan emboss tidak memakai tinta, jadi warna tidak menentukan keterbacaan.
  if (technique !== "LASER_ENGRAVE" && technique !== "EMBOSS") {
    const bg = d.layout === "plaque" ? d.accent : (surface ?? d.productColor);
    const c = contrast(d.ink, bg);
    if (c < 2.5) hit(35, "error", "Warna teks hampir menyatu dengan latarnya. Ganti salah satu warna.");
    else if (c < 4) hit(10, "warn", "Kontras teks sedang; akan terlihat halus dari jauh.");
  }
  if (d.logo && l.mark) {
    const s = Math.min(l.mark.w / d.logo.width, l.mark.h / d.logo.height);
    const dpi = 25.4 / s;
    if (dpi < 150) hit(30, "error", d.logo.ai ? `Gambar AI terlalu kecil (${Math.round(dpi)} DPI). Buat gambar baru.` : `Logo terlalu kecil (${Math.round(dpi)} DPI). Unggah versi yang lebih besar.`);
    else if (dpi < area.min_dpi) hit(8, "warn", `${d.logo.ai ? "Gambar AI" : "Logo"} ${Math.round(dpi)} DPI, sedikit di bawah standar ${area.min_dpi} DPI.`);
  }
  // Satu nada selalu disaring ulang saat digambar, jadi hanya teknik lain yang bergantung pada asal gambarnya.
  if (d.logo?.ai && d.logo.technique && d.logo.technique !== technique && technique !== "LASER_ENGRAVE" && technique !== "EMBOSS" && technique !== "UV_PRINT") hit(25, "error", `Gambar AI ini dibuat untuk ${TECHNIQUE_LABEL[d.logo.technique as Technique]}. Buat gambar baru agar sesuai standar ${TECHNIQUE_LABEL[technique]}.`);
  if (d.qr && l.qr) {
    const modules = qrModules(d.qr);
    if (!modules) hit(40, "error", "Tautan QR terlalu panjang.");
    // 8 modul tambahan adalah zona tenang di sekeliling kode.
    else if (l.qr.w / (modules + 8) < 0.4) hit(25, "error", "Kode QR terlalu rapat untuk dipindai. Pakai tautan lebih pendek.");
    if (technique === "EMBOSS" || technique === "EMBROIDERY") hit(25, "error", "Kode QR tidak terbaca dengan teknik ini. Pilih teknik cetak lain.");
  }
  if (technique === "EMBROIDERY" && ["botanical", "kawung", "floral", "arabesque", "celestial", "mendung", "truntum", "songket", "guilloche", "wave", "quatrefoil", "palm"].includes(d.pattern)) hit(12, "warn", "Motif halus disederhanakan saat dibordir.");
  if (technique === "EMBROIDERY" && d.logo?.ai) hit(5, "warn", "Detail gambar AI disederhanakan saat dibordir.");
  return { score: Math.max(0, score), flags };
}

export const PASS_SCORE = 80;

/** Menyederhanakan konsep selangkah demi selangkah sampai lolos di area cetak produk ini. */
export function adapt(d: Design, area: PrintArea, technique: Technique, surface: string | null): Design {
  // Huruf hias butuh ruang lebih; di area kecil diganti huruf klasik.
  const plain = isHand(d.font) || ["roman", "playfair", "italiana", "poiret"].includes(d.font) ? "serif" : d.font;
  const steps: Partial<Design>[] = [
    {}, { monogram: false }, { monogram: false, font: plain }, { monogram: false, font: plain, layout: "center", pattern: "none" },
    // Permukaan berwarna tetap: pilih tinta yang pasti terbaca.
    { monogram: false, font: plain, layout: "center", pattern: "none", ink: contrast("#FAF9F6", surface ?? d.productColor) > contrast("#1A1A1D", surface ?? d.productColor) ? "#FAF9F6" : "#1A1A1D" },
  ];
  const tries = steps.map((s) => ({ ...d, ...s }));
  return tries.find((t) => preflight(t, area, technique, surface).score >= PASS_SCORE) ?? tries.at(-1)!;
}
