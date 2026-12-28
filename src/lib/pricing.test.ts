import { existsSync } from "node:fs";
import { DEFAULTS } from "./content.ts";
import { PACKAGES } from "./packages.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { LIBRARY } from "./concepts.ts";
import { nextPath, phone } from "./http.ts";
import { PASS_SCORE, adapt, layout, preflight } from "./preflight.ts";
import { MIN_MARGIN, allocate, earliestDate, quote, type Capacity } from "./pricing.ts";
import { LAYOUTS, MOODS, SEGMENTS, TECHNIQUES, type Design, type Packaging, type Sku } from "./types.ts";

const own = new URL("../../db/seed.json", import.meta.url); // tidak masuk git; di hasil clone dipakai harga contoh
const seed = JSON.parse(readFileSync(existsSync(own) ? own : new URL("../../db/seed.example.json", import.meta.url), "utf8"));
const skus: Sku[] = seed.skus.map((s: Sku) => ({ ...s, id: s.code, is_active: true }));
const packs: Packaging[] = seed.packagings;
const idle: Capacity = Object.fromEntries(seed.machines.map((m: { technique: string; daily_capacity: number }) => [m.technique, { daily: m.daily_capacity, backlog: 0 }]));
const from = "2027-01-01";

test("margin tidak pernah di bawah batas untuk semua SKU, teknik, ukuran, dan volume", () => {
  for (const sku of skus) for (const t of sku.techniques) for (const s of sku.sizes) for (const p of packs) for (const qty of [sku.moq, 99, 100, 300, 500, 2000]) {
    const q = quote([{ sku, technique: t.code, size: s.label }], p, qty);
    assert.ok(q.marginPct >= MIN_MARGIN - 1e-9, `${sku.code} ${t.code} ${qty}: ${q.marginPct}`);
    assert.equal(q.total, q.perUnit * qty);
  }
});

test("paket selalu di dalam budget, MOQ, dan tanggal", () => {
  for (const segment of SEGMENTS) for (const budget of [2e6, 5e6, 15e6, 50e6]) for (const qty of [50, 200, 1000]) {
    const { tiers, hint } = allocate({ budget, qty, targetDate: "2027-02-15", segment }, skus, packs, idle, from);
    for (const t of tiers) {
      assert.ok(t.total <= budget && t.earliest <= "2027-02-15");
      assert.ok(t.lines.every((l) => l.sku.moq <= qty));
    }
    assert.equal(tiers.length === 0, hint !== null);
  }
});

test("budget wajar menghasilkan tiga paket (FR-03)", () => {
  for (const segment of SEGMENTS)
    assert.equal(allocate({ budget: 15e6, qty: 200, targetDate: "2027-02-15", segment }, skus, packs, idle, from).tiers.length, 3, segment);
});

test("paket pilihan memakai harga katalog, muat di budget awal hero, dan melepas barang yang tidak tersedia", () => {
  for (const segment of ["WEDDING", "CORPORATE", "UMKM"] as const) {
    const brief = { budget: 30e6, qty: 200, targetDate: "2027-02-15", segment }, { featured: f } = allocate(brief, skus, packs, idle, from), pack = PACKAGES[segment];
    assert.deepEqual([f!.lines.map((l) => l.sku.code), f!.packaging.code], [pack.slots.map((s) => s.sku), pack.packaging]);
    assert.equal(f!.total, quote(f!.lines, f!.packaging, 200).total);
    assert.ok(f!.total <= DEFAULTS.hero.budget, `${segment} ${f!.total}`);
    assert.ok(existsSync(new URL(`../../public/models/${pack.box}.glb`, import.meta.url)) && existsSync(new URL(`../../public/packs/${segment.toLowerCase()}.webp`, import.meta.url)));
    const off = (n: number, change: object) => allocate(brief, skus.map((s) => (pack.slots.slice(0, n).some((x) => x.sku === s.code) ? { ...s, ...change } : s)), packs, idle, from).featured;
    assert.deepEqual(off(1, { is_active: false })!.lines.map((l) => l.sku.code), pack.slots.slice(1).map((s) => s.sku));
    assert.equal(off(1, { stock: 10 })!.lines.length, 2);
    assert.equal(off(2, { is_active: false }), null, "satu barang bukan paket");
  }
});

test("produk pilihan dari katalog ada di setiap paket", () => {
  for (const sku of skus) {
    const { tiers } = allocate({ budget: 50e6, qty: 200, targetDate: "2027-06-01", segment: "WEDDING", sku: sku.code }, skus, packs, idle, from);
    assert.ok(tiers.length > 0 && tiers.every((t) => t.lines.some((l) => l.sku.code === sku.code)), sku.code);
  }
});

test("antrean mesin memundurkan tanggal dan tanggal mustahil diberi saran", () => {
  const line = { sku: skus[0]!, technique: skus[0]!.techniques[0]!.code, size: skus[0]!.sizes[0]!.label };
  const busy = { ...idle, [line.technique]: { ...idle[line.technique]!, backlog: idle[line.technique]!.daily * 5 } };
  assert.ok(earliestDate([line], 200, busy, from) > earliestDate([line], 200, idle, from));
  const { tiers, hint } = allocate({ budget: 15e6, qty: 200, targetDate: "2027-01-02", segment: "WEDDING" }, skus, packs, idle, from);
  assert.equal(tiers.length, 0);
  assert.ok(hint!.earliest! > "2027-01-02");
});

const design = (over: Partial<Design> = {}): Design => ({ main: "Raka & Nadia", sub: "25 . 01 . 2027", mood: "luxury", qr: "", logo: null, ...LIBRARY.luxury[0], ...over });

test("semua konsep pustaka lolos preflight di semua produk dan teknik setelah disesuaikan", () => {
  for (const mood of MOODS) for (const concept of LIBRARY[mood]) for (const sku of skus) for (const { code } of sku.techniques) {
    const r = preflight(adapt(design({ mood, ...concept }), sku.print_area_spec, code, sku.surface), sku.print_area_spec, code, sku.surface);
    assert.ok(r.score >= PASS_SCORE, `${mood}/${concept.name}/${sku.code}: ${JSON.stringify(r)}`);
  }
});

test("elemen tidak pernah keluar dari safe zone", () => {
  const art = { id: "x", width: 1900, height: 1900, ai: true };
  for (const sku of skus) for (const lay of LAYOUTS) for (const qr of ["", "https://dijiwa.web.id/x"]) for (const over of [{}, { logo: art }, { logo: art, main: "", sub: "" }]) {
    const l = layout(design({ layout: lay, pattern: "deco", qr, ...over }), sku.print_area_spec);
    for (const b of [l.main, l.sub, l.mark, l.qr]) if (b) {
      assert.ok(b.h > 0 && b.x >= l.safe.x - 1e-6 && b.y >= l.safe.y - 1e-6, `${sku.code} ${lay}`);
      assert.ok(b.x + b.w <= l.safe.x + l.safe.w + 1e-6 && b.y + b.h <= l.safe.y + l.safe.h + 1e-6, `${sku.code} ${lay}`);
    }
  }
});

test("gambar AI polos di tengah lolos preflight di semua produk", () => {
  const over = { logo: { id: "x", width: 1900, height: 1900, ai: true }, layout: "center", pattern: "none", monogram: false } as const;
  for (const sku of skus) for (const { code } of sku.techniques) {
    const r = preflight(design({ ...over, ink: "#1A1A1D", productColor: "#EFECE6" }), sku.print_area_spec, code, sku.surface);
    assert.ok(r.score >= PASS_SCORE, `${sku.code}/${code}: ${JSON.stringify(r)}`);
  }
});

test("preflight menangkap desain bermasalah", () => {
  const area = skus.find((s) => s.code === "tumbler")!.print_area_spec;
  assert.ok(preflight(design({ ink: "#1A1A1D" }), area, "UV_PRINT", null).score < PASS_SCORE, "kontras");
  assert.ok(preflight(design({ main: "" }), area, "UV_PRINT", null).score < PASS_SCORE, "kosong");
  assert.ok(preflight(design({ logo: { id: "x", width: 60, height: 60 } }), area, "UV_PRINT", null).score < PASS_SCORE, "logo");
  assert.ok(preflight(design({ qr: "https://dijiwa.web.id/" }), area, "EMBOSS", null).score < PASS_SCORE, "qr emboss");
  assert.ok(TECHNIQUES.length === seed.machines.length);
});

test("nomor WhatsApp dinormalkan ke bentuk internasional", () => {
  for (const v of ["0812 3456-7890", "6281234567890", "+62 812 3456 7890", "81234567890"]) assert.equal(phone(v), "+6281234567890");
  assert.equal(phone("(021) 5550 1234"), "+622155501234");
  assert.equal(phone("+65 9123 4567"), "+6591234567");
  for (const v of ["", "---------", "0812", "08123456789012345", "+62 0812 3456 7890", "0812abc45678", null]) assert.throws(() => phone(v));
});

test("tujuan setelah masuk tidak bisa keluar dari situs", () => {
  assert.equal(nextPath("/studio/canvas/a-1?x=1"), "/studio/canvas/a-1?x=1");
  for (const v of ["//jahat.id", "/\\jahat.id", "/\t/jahat.id", "https://jahat.id", "javascript:alert(1)", undefined]) assert.equal(nextPath(v), "/orders");
});
