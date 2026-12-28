import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import sharp from "sharp";
import { initialsOf, onlyInitials, printed, type Design } from "./types.ts";

// "server-only" hanya dikenal oleh Next.js.
registerHooks({ resolve: (name, context, next) => (name === "server-only" ? { url: "data:text/javascript,", shortCircuit: true } : next(name, context)) });
const { finish } = await import("./imagine.ts");

const svg = (inner: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${inner}</svg>`);
const art = svg(`<defs><linearGradient id="g"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient></defs>
  <circle cx="400" cy="400" r="220" fill="url(#g)"/><circle cx="700" cy="700" r="120" fill="#0a0" opacity=".6"/><path d="M100 900H900" stroke="#222" stroke-width="2"/>`);
const read = async (b: Buffer) => {
  const { data, info } = await sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const colours = new Set<string>(); let soft = 0;
  for (let i = 0; i < data.length; i += 4) { const a = data[i + 3]!; if (a > 0 && a < 255) soft++; if (a === 255) colours.add(data.subarray(i, i + 3).join()); }
  return { data, ...info, colours, soft };
};

test("gambar AI bordir selalu paling banyak 4 warna datar tanpa bagian tembus pandang", async () => {
  const r = await read(await finish(art, "EMBROIDERY", 40));
  assert.ok(r.colours.size <= 4 && r.colours.size > 1, `${r.colours.size} warna`);
  assert.equal(r.soft, 0);
});
test("garis yang terlalu tipis ditebalkan sampai batas mesin, bukan hilang", async () => {
  const r = await read(await finish(art, "EMBROIDERY", 40)); // 1 mm di gambar 40 mm = 51 px
  const x = Math.round(r.width * 0.75); let run = 0;
  for (let y = Math.round(r.height * 0.9); y < r.height; y++) if (r.data[(y * r.width + x) * 4 + 3]) run++;
  assert.ok(run >= 45, `tebal ${run} px`);
});
test("grafir dan emboss selalu satu nada, latar putih dibuang", async () => {
  for (const t of ["LASER_ENGRAVE", "EMBOSS"] as const) {
    const r = await read(await finish(svg('<rect width="1024" height="1024" fill="#fff"/><circle cx="500" cy="500" r="200" fill="#333"/>'), t, 40));
    assert.deepEqual([...r.colours], ["0,0,0"]); assert.equal(r.soft, 0); assert.ok(r.width < 1000);
  }
});
test("gambar berlatar penuh atau kosong ditolak", async () => {
  await assert.rejects(finish(svg('<rect width="1024" height="1024" fill="#fee"/><circle cx="500" cy="500" r="200" fill="#333"/>'), "DTF", 40), /berlatar penuh/);
  await assert.rejects(finish(svg('<circle cx="500" cy="500" r="5"/>'), "UV_PRINT", 40), /kosong/);
});
test("inisial pasangan satu huruf per orang", () => {
  const d = (o: object) => ({ main: "", sub: "", monogram: true, logo: null, ...o }) as Design;
  for (const [main, want] of [["Raka & Dinda", "RD"], ["Raka Putra & Dinda Ayu", "RD"], ["raka dan dinda", "RD"], ["Kopi Senja", "KS"], ["Élodie + Yusuf", "ÉY"], ["Dandan", "D"], ["", ""]]) assert.equal(initialsOf(d({ main })), want, main);
  assert.equal(initialsOf(d({ main: "Raka & Dinda", initials: "r.d" })), "RD");
  assert.deepEqual(printed(d({ main: "Raka & Dinda", sub: "2027", initialsOnly: true })), ["Inisial RD", "2027"]);
  assert.equal(onlyInitials(d({ main: "Raka", initialsOnly: true, monogram: false })), false);
});
