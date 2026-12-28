import { layout } from "./preflight.ts";
import { TECHNIQUE_LABEL, type OrderItem, type Technique } from "./types.ts";

/** Standar produksi dijiwa per teknik. Satu sumber untuk instruksi ke AI, pemaksaan hasil gambar, dan keterangan di studio. */
export const RULES: Record<Technique, { /** Garis tertipis, mm. */ line: number; /** Jumlah warna datar; null = bebas, 1 = satu nada. */ colours: number | null; brief: string; note: string }> = {
  LASER_ENGRAVE: { line: 0.2, colours: 1, brief: "Solid black line art in one flat tone. No grey, shading, gradients or large solid areas.", note: "satu nada tanpa bayangan" },
  EMBOSS: { line: 0.4, colours: 1, brief: "Solid black shapes in one flat tone, simple and open. No grey, shading, gradients or fine texture.", note: "satu nada, bentuk sederhana" },
  EMBROIDERY: { line: 1, colours: 4, brief: "At most 4 flat thread colours, bold simple shapes. No gradients, shading or fine texture.", note: "maksimal 4 warna benang tanpa gradasi" },
  "3D_PRINT": { line: 0.8, colours: 3, brief: "At most 3 flat colours, bold simple shapes. No gradients or fine texture.", note: "maksimal 3 warna datar" },
  DTF: { line: 0.3, colours: null, brief: "Full colour with crisp solid edges. No glow, soft shadow, or semi-transparent areas.", note: "penuh warna, tepi tegas tanpa bagian tembus pandang" },
  UV_PRINT: { line: 0.15, colours: null, brief: "Full colour with crisp edges.", note: "penuh warna" },
};
const mm = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 2 });
export const ruleNote = (t: Technique) => `${TECHNIQUE_LABEL[t]}: ${RULES[t].note}, garis minimal ${mm(RULES[t].line)} mm.`;

/** Sisi gambar AI di produk ini, mm. */
export const artSize = ({ design, sku }: Pick<OrderItem, "design" | "sku">) => {
  const m = layout({ ...design, monogram: false, logo: { id: "", width: 1, height: 1, ai: true } }, sku.print_area_spec).mark!;
  return Math.min(m.w, m.h);
};

/** Memaksa piksel mengikuti aturan teknik: model AI bisa mengabaikan instruksi, mesin tidak. */
export type Pixels = { data: Uint8Array; width: number; height: number };

/** Menebalkan masker biner sebanyak `r` piksel ke segala arah (persegi); `value` 0 berarti mengikis. Waktunya tidak bergantung pada `r`. */
function grow(mask: Uint8Array, w: number, h: number, r: number, value = 255) {
  const pass = (src: Uint8Array, lines: number, length: number, stride: number, step: number) => {
    const out = new Uint8Array(src.length).fill(255 - value);
    for (let l = 0; l < lines; l++) for (let i = 0, from = l * stride, until = -1; i < length; i++) {
      // Titik sumber di i mengisi i-r sampai i+r.
      if (src[from + i * step] === value) { for (let j = Math.max(until + 1, i - r); j <= Math.min(length - 1, i + r); j++) out[from + j * step] = value; until = Math.min(length - 1, i + r); }
    }
    return out;
  };
  return pass(pass(mask, h, w, w, 1), w, h, 1, w);
}
export type Fault = "background" | "empty";

export function conform({ data, width, height }: Pixels, technique: Technique, sizeMm: number): Fault | null {
  const { colours, line } = RULES[technique], n = width * height, mono = colours === 1;
  const seen = (i: number) => data[i * 4 + 3]! > 127 && (!mono || data[i * 4]! * 0.3 + data[i * 4 + 1]! * 0.59 + data[i * 4 + 2]! * 0.11 < 150);
  let mask = new Uint8Array(n), filled = 0;
  for (let i = 0; i < n; i++) if (seen(i)) { mask[i] = 255; filled++; }
  if (filled < n * 0.004) return "empty";
  if (filled > n * 0.9) return "background";
  if (technique === "UV_PRINT") return null; // tinta UV mencetak gradasi dan tembus pandang apa adanya

  // Garis yang lebih tipis dari batas mesin ditebalkan, bukan dibuang, supaya gambarnya tidak bolong.
  const radius = Math.min(40, Math.round(((line / sizeMm) * Math.max(width, height)) / 2));
  const before = mask;
  for (let round = 0; radius > 0 && round < 4; round++) {
    const solid = grow(grow(mask, width, height, radius, 0), width, height, radius), near = grow(solid, width, height, Math.max(2, Math.round(radius * 0.35)));
    // Sisa tepat di pinggir bagian tebal hanyalah lengkung sudutnya, bukan garis tipis.
    const thin = mask.map((v, i) => (v && !near[i] ? 255 : 0));
    if (!thin.includes(255)) break;
    const wide = grow(thin, width, height, Math.max(1, Math.ceil(radius / 2)));
    mask = mask.map((v, i) => v | wide[i]!);
  }
  if (!mono) spread(data, before, mask, width, height);
  const palette = colours && !mono ? pick(data, mask, colours) : null;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    data[p + 3] = mask[i]!;
    if (mono) data[p] = data[p + 1] = data[p + 2] = 0;
    else if (palette && mask[i]) { const c = palette[nearest(palette, data, p)]!; data[p] = c[0]!; data[p + 1] = c[1]!; data[p + 2] = c[2]!; }
  }
  return null;
}

/** Piksel baru hasil penebalan mengambil warna tetangga terdekatnya yang sudah berwarna. */
function spread(data: Uint8Array, from: Uint8Array, to: Uint8Array, w: number, h: number) {
  const done = from.slice(), queue: number[] = [];
  for (let i = 0; i < done.length; i++) if (done[i]) { const x = i % w; if ((x && !done[i - 1]) || (x < w - 1 && !done[i + 1]) || (i >= w && !done[i - w]) || (i < w * (h - 1) && !done[i + w])) queue.push(i); }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]!, x = i % w;
    for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < done.length && !done[j] && to[j]) { done[j] = 255; data.copyWithin(j * 4, i * 4, i * 4 + 3); queue.push(j); }
  }
}
const nearest = (palette: number[][], d: Uint8Array, p: number) => {
  let best = 0, least = Infinity;
  palette.forEach((c, i) => { const e = (c[0]! - d[p]!) ** 2 + (c[1]! - d[p + 1]!) ** 2 + (c[2]! - d[p + 2]!) ** 2; if (e < least) { least = e; best = i; } });
  return best;
};
/** K-means kecil atas contoh piksel; pusat awal dipilih yang paling berjauhan supaya hasilnya selalu sama. */
function pick(data: Uint8Array, mask: Uint8Array, count: number) {
  const points: number[] = [], step = Math.max(1, Math.floor(mask.length / 60_000));
  for (let i = 0; i < mask.length; i += step) if (mask[i]) points.push(i * 4);
  const rgb = (p: number) => [data[p]!, data[p + 1]!, data[p + 2]!];
  let centres = [rgb(points[0]!)];
  while (centres.length < count) {
    let far = points[0]!, most = 0;
    for (const p of points) { const c = centres[nearest(centres, data, p)]!, e = (c[0]! - data[p]!) ** 2 + (c[1]! - data[p + 1]!) ** 2 + (c[2]! - data[p + 2]!) ** 2; if (e > most) { most = e; far = p; } }
    if (most < 400) break; // sisa warnanya sudah praktis sama
    centres.push(rgb(far));
  }
  for (let round = 0; round < 8; round++) {
    const sum = centres.map(() => [0, 0, 0, 0]);
    for (const p of points) { const s = sum[nearest(centres, data, p)]!; s[0]! += data[p]!; s[1]! += data[p + 1]!; s[2]! += data[p + 2]!; s[3]!++; }
    centres = centres.map((c, i) => (sum[i]![3] ? sum[i]!.slice(0, 3).map((v) => Math.round(v / sum[i]![3]!)) : c));
  }
  return centres;
}
