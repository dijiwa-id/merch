// Memeriksa setiap produk katalog di browser: motif selalu utuh, dan setiap huruf berada di dalam panel, di zona aman, tanpa menimpa elemen lain.
// Pakai: node scripts/proof.mjs http://localhost:3000  (server hanya dipakai untuk berkas huruf)
import { buildSync } from "esbuild";
import { existsSync, readFileSync } from "node:fs";
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:3000";
const { outputFiles } = buildSync({
  stdin: { resolveDir: process.cwd(), loader: "ts", contents: 'import * as a from "./src/lib/artwork.ts"; import * as t from "./src/lib/types.ts"; import * as p from "./src/lib/preflight.ts"; import { FULL_BLEED } from "./src/lib/patterns.ts"; Object.assign(window, { A: { ...a, ...t, ...p, FULL_BLEED } });' },
  bundle: true, format: "iife", write: false, define: { "process.env.ASSET_VERSION": '""' },
});
const { skus } = JSON.parse(readFileSync(existsSync("db/seed.json") ? "db/seed.json" : "db/seed.example.json", "utf8"));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const areas = [...new Map(skus.map((s) => [JSON.stringify(s.print_area_spec), s])).values()], shards = 6;

const check = async (areas) => {
  const bad = new Map(), fail = (kind, where) => bad.set(kind, [...(bad.get(kind) ?? []), where]);
  const make = (o) => ({ main: "Raka & Dinda", sub: "12 . 12 . 2027", mood: "luxury", pattern: "none", layout: "center", font: "serif", ink: "#101010", accent: "#101010", productColor: "#ffffff", monogram: false, qr: "", logo: null, ...o });
  for (const font of A.FONTS) await A.loadFonts({ font });
  await document.fonts.ready;
  let patterns = 0, texts = 0;

  // 1. Motif digambar tanpa klip di kanvas yang lebih besar: tinta di luar bidang atau di dalam panel berarti ada motif yang akan terpotong.
  const pad = 40, canvas = document.createElement("canvas"), c = canvas.getContext("2d", { willReadFrequently: true });
  for (const { code, print_area_spec: a } of areas) for (const layout of ["center", "band", "frame", "plaque"]) for (const pattern of A.PATTERNS) {
    if (pattern === "none" || A.FULL_BLEED.includes(pattern)) continue;
    const k = 200 / Math.max(a.width_mm, a.height_mm), W = a.width_mm, H = a.height_mm, unit = Math.min(W, H) / 5, l = A.layout(make({ pattern, layout }), a), p = l.panel;
    const top = p.y + p.h + unit * 0.15, r = layout === "band" ? { x: 0, y: top, w: W, h: H - top } : { x: 0, y: 0, w: W, h: H };
    const hole = layout === "frame" || layout === "plaque" ? { box: p, curved: false, inside: (x, y) => x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h } : null;
    canvas.width = Math.round(W * k) + 2 * pad; canvas.height = Math.round(H * k) + 2 * pad;
    c.setTransform(k, 0, 0, k, pad, pad);
    A.pattern(c, { pattern, layout, ink: "#101010" }, r, unit, "#101010", false, hole);
    const px = c.getImageData(0, 0, canvas.width, canvas.height).data, slack = 1.5 / k; let out = 0, ink = 0;
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
      if (px[(y * canvas.width + x) * 4 + 3] < 60) continue;
      ink++;
      const X = (x + 0.5 - pad) / k, Y = (y + 0.5 - pad) / k;
      if (X < r.x - slack || Y < r.y - slack || X > r.x + r.w + slack || Y > r.y + r.h + slack || (hole && X > p.x + slack && X < p.x + p.w - slack && Y > p.y + slack && Y < p.y + p.h - slack)) out++;
    }
    patterns++;
    if (out) fail("motif terpotong", `${code} ${layout} ${pattern} ${out}px`);
    if (!ink) fail("motif kosong", `${code} ${layout} ${pattern}`);
  }

  // 2. Setiap teks dicatat saat digambar, lalu bentuk hurufnya dibandingkan dengan panel dan elemen lain.
  const real = CanvasRenderingContext2D.prototype.fillText; let drawn = [];
  CanvasRenderingContext2D.prototype.fillText = function (s, x, y) {
    if (this.canvas === canvas) { const m = this.measureText(s); drawn.push({ x: x - m.actualBoundingBoxLeft, y: y - m.actualBoundingBoxAscent, r: x + m.actualBoundingBoxRight, b: y + m.actualBoundingBoxDescent, size: parseFloat(this.font.match(/([\d.]+)px/)[1]) }); }
    return real.call(this, s, x, y);
  };
  const names = ["Raka & Dinda", "Muhammad Ghifary & Fatimah Q", "WILHELMINA & MAXIMILIANA WW", "gypqjf & Yg"];
  for (const { code, print_area_spec: a } of areas) for (const layout of A.LAYOUTS) for (const font of A.FONTS) for (const main of names) for (const more of [{}, { monogram: true }, { monogram: true, initialsOnly: true }, { qr: "https://dijiwa.web.id/x" }]) {
    const d = make({ layout, font, main, pattern: "sunburst", ...more }), l = A.layout(d, a), k = 400 / Math.max(a.width_mm, a.height_mm), p = l.panel;
    drawn = [];
    A.drawArtwork(canvas, d, a, { pxPerMm: k, technique: "UV_PRINT", surface: null, logo: null });
    const where = `${code} ${layout} ${font} "${main}" ${Object.keys(more)}`, t = 0.6;
    const inside = (x, y) => { const u = (x - p.x - p.w / 2) / (p.w / 2); if (layout === "medallion") return u * u + ((y - p.y - p.h / 2) / (p.h / 2)) ** 2 <= 1; if (layout === "arch") { const q = Math.min(p.w / 2, p.h * 0.38); return y > p.y + q ? Math.abs(u) <= 1 : u * u + ((y - p.y - q) / q) ** 2 <= 1; } return true; };
    const boxes = drawn.map((q) => ({ x: (q.x + t) / k, y: (q.y + t) / k, r: (q.r - t) / k, b: (q.b - t) / k }));

    for (const q of boxes) {
      if (q.x < p.x || q.y < p.y || q.r > p.x + p.w || q.b > p.y + p.h || ![[q.x, q.y], [q.r, q.y], [q.x, q.b], [q.r, q.b]].every(([x, y]) => inside(x, y))) fail("teks keluar panel", `${where} ${(Math.max(p.x - q.x, p.y - q.y, q.r - p.x - p.w, q.b - p.y - p.h) * k).toFixed(1)}px`);
    }
    const all = [...boxes, ...[l.mark, l.qr].filter(Boolean).map((m) => { const s = m === l.mark ? Math.min(m.w, m.h) : m.w; return { x: m.x + (m.w - s) / 2, y: m.y + (m.h - s) / 2, r: m.x + (m.w + s) / 2, b: m.y + (m.h + s) / 2 }; })];
    all.forEach((q, i) => all.slice(i + 1).forEach((z) => { if (q.x < z.r && z.x < q.r && q.y < z.b && z.y < q.b) fail("saling menimpa", `${where} ${(Math.min(q.r - z.x, z.r - q.x, q.b - z.y, z.b - q.y) * k).toFixed(1)}px ${i}`); }));
    // Ukuran yang dijanjikan pemeriksaan proof harus sama dengan yang digambar.
    if (!A.onlyInitials(d) && drawn[0] && drawn[0].size / k < (l.main.h / l.lines.length) * 0.65) fail("lebih kecil dari proof", `${where} ${((drawn[0].size / k / l.main.h) * l.lines.length).toFixed(2)}`);
    texts++;
  }
  return { patterns, texts, bad: [...bad] };
};
const parts = await Promise.all(Array.from({ length: shards }, async (_, n) => {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${base}/login`);
  await page.addScriptTag({ content: outputFiles[0].text });
  return page.evaluate(check, areas.filter((_, i) => i % shards === n));
}));
await browser.close();
const found = {};
for (const { bad } of parts) for (const [kind, list] of bad) (found[kind] ??= []).push(...list);
const sum = (key) => parts.reduce((n, p) => n + p[key], 0);
console.log(JSON.stringify({ produk: skus.length, area: areas.length, motif: sum("patterns"), teks: sum("texts"), masalah: Object.fromEntries(Object.entries(found).map(([k, v]) => [k, { jumlah: v.length, contoh: v.filter((_, i) => i % Math.ceil(v.length / 14) === 0) }])) }, null, 1));
if (Object.keys(found).length) process.exitCode = 1;
