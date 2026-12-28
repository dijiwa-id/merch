import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { DEFAULTS, SECTIONS, type SectionId } from "./content.ts";
import { clean } from "./fields.ts";
import { checkGlb } from "./glb.ts";

registerHooks({ resolve: (name, context, next) => (name === "server-only" ? { url: "data:text/javascript,", shortCircuit: true } : next(name, context)) });
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "djw-"));
process.on("exit", () => rmSync(process.env.DATA_DIR!, { recursive: true, force: true }));

const { query, tx } = await import("./db.ts");
const { createBill } = await import("./bills.ts");
const { adjustStock, copySku, deleteSku, restoreSku, saveSku, skuValues, stockMoves } = await import("./inventory.ts");
const { catalog, createOrder, getOrder, move, orderView, publicSku, reorder } = await import("./orders.ts");
const { getContent } = await import("./cms.ts");

const user = randomUUID();
await query("INSERT INTO users (id) VALUES ($1)", [user]);
const { skus } = await catalog();
const fresh = async (id: string) => (await catalog()).skus.find((s) => s.id === id)!;
/** Produk milik tes ini sendiri, supaya bisa dijalankan berulang di database yang sama. */
const product = async () => (await copySku(skus.find((s) => s.code === "tumbler")!.id, `uji-${randomUUID().slice(0, 8)}`, skuValues(skus.find((s) => s.code === "tumbler")!))).id;
const design: any = { main: "Uji", sub: "", mood: "luxury", pattern: "none", layout: "center", font: "serif", ink: "#1A1A1D", accent: "#D4AF37", productColor: "#EFECE6", monogram: false, qr: "", logo: null };
const order = async (id: string, qty: number, over = {}) => {
  const sku = await fresh(id);
  return createOrder(user, { segment: "WEDDING", budget: 50_000_000, qty, targetDate: "2030-01-01", packaging: "POLY", items: [{ sku, technique: sku.techniques[0]!.code, size: sku.sizes[0]!.label, design, ...over }] });
};
const pay = async (id: string) => { await query("UPDATE orders SET status='PROOF_LOCKED' WHERE id=$1", [id]); return tx((t) => move(t, id, "PROOF_LOCKED", "DP_PAID")); };

test("stok berkurang sekali saat DP masuk, termasuk cadangan reject", async () => {
  const id = await product();
  await pay(await order(id, 100));
  assert.equal((await fresh(id)).stock, null, "yang tidak dilacak tetap tidak dilacak");
  await adjustStock(id, { kind: "COUNT", qty: 250, note: "awal" });
  const o = await order(id, 200);
  assert.equal((await fresh(id)).stock, 250, "draf belum memakai stok");
  assert.equal(await pay(o), true);
  const left = (await fresh(id)).stock!;
  assert.ok(left >= 43 && left <= 44, String(left)); // 200 + 3%
  assert.equal(await tx((t) => move(t, o, "PROOF_LOCKED", "DP_PAID")), false);
  assert.equal((await fresh(id)).stock, left, "notifikasi kedua tidak mengurangi lagi");
  const [last] = await stockMoves(id);
  assert.deepEqual([last!.kind, last!.delta, last!.balance, last!.order_id], ["ORDER", left - 250, left, o]);
  await assert.rejects(order(id, 200), /Stok/);
  const after = await fresh(id);
  assert.equal(publicSku(after).soldOut, true);
  assert.ok(!("stock" in publicSku(await fresh(id))) && ["base_hpp", "vendor", "avg_cost", "publish_price"].every((k) => !(k in publicSku(after))));
});

test("koreksi stok menolak angka yang mustahil", async () => {
  const id = await product();
  await adjustStock(id, { kind: "COUNT", qty: 10 });
  await assert.rejects(adjustStock(id, { kind: "OUT", qty: 11 }), /10 pcs/);
  await assert.rejects(createBill({ category: "STOCK", sku_id: id, vendor: "PT Uji", qty: -5, unit_cost: 1000 }));
  await assert.rejects(adjustStock(id, { kind: "ORDER", qty: 1 }));
  await Promise.all(Array.from({ length: 5 }, () => adjustStock(id, { kind: "OUT", qty: 2 })));
  assert.equal((await fresh(id)).stock, 0);
});

test("menghapus teknik atau ukuran memindahkan draf, dan pesanan lama tetap terbuka", async () => {
  const id = await product(), old = await fresh(id), v = skuValues(old);
  const pick = { technique: old.techniques[1]!.code, size: old.sizes[1]!.label };
  const draft = await order(id, 100, pick), locked = await order(id, 100, pick);
  await pay(locked);
  await saveSku(id, { ...v, techniques: v.techniques.slice(0, 1), sizes: v.sizes.slice(0, 1) });
  const d = await getOrder(draft), l = await getOrder(locked);
  assert.deepEqual([d.items[0]!.technique, d.items[0]!.size, d.rev], [old.techniques[0]!.code, old.sizes[0]!.label, 1]);
  assert.deepEqual([l.items[0]!.technique, l.rev], [pick.technique, 0]);
  await orderView(draft); await orderView(locked); await reorder(locked, user);
  await assert.rejects(saveSku(id, { ...v, print_area_spec: { ...v.print_area_spec, width_mm: 100 } }), /1 pesanan berjalan/);
});

test("data produk yang merusak harga atau model ditolak", async () => {
  const id = await product(), v = skuValues(await fresh(id));
  for (const salah of [{ margin_pct: 29 }, { techniques: [] }, { techniques: [v.techniques[0], v.techniques[0]] }, { sizes: [{ label: "S", hpp: -99_000_000 }] }, { image: "https://jahat.id/x.png" }, { model_file: `/api/v1/files/${randomUUID()}` }, { print_area_spec: { ...v.print_area_spec, width_mm: 2000, min_dpi: 600 } }, { moq: "50" }])
    await assert.rejects(saveSku(id, { ...v, ...salah }), JSON.stringify(salah));
  await assert.rejects(copySku(id, "tumbler", v), /sudah dipakai/);
  await assert.rejects(copySku(id, "../x", v));
  await saveSku(id, v);
});

test("isi bawaan CMS lolos aturannya sendiri; tautan berbahaya dan kunci asing tidak", () => {
  for (const id of Object.keys(SECTIONS) as SectionId[]) assert.deepEqual(clean(SECTIONS[id].fields, DEFAULTS[id]), DEFAULTS[id], id);
  for (const href of ["javascript:alert(1)", "//jahat.id", "/\\jahat.id", "http://x.id", ""]) assert.throws(() => clean(SECTIONS.cta.fields, { ...DEFAULTS.cta, href }), href);
  assert.ok(!("asing" in clean(SECTIONS.cta.fields, { ...DEFAULTS.cta, asing: 1 })));
});

test("susunan beranda lama tetap memunculkan bagian yang baru dibuat", async () => {
  await query("INSERT INTO content (section,live) VALUES ('layout',$1)", [JSON.stringify({ blocks: [{ id: "cta", show: false }, { id: "testimonials", show: true }] })]);
  const { blocks } = (await getContent()).layout;
  assert.deepEqual([blocks.length, blocks[0], blocks.at(-1)], [DEFAULTS.layout.blocks.length, { id: "cta", show: false }, { id: "gallery", show: true }]);
  await query("DELETE FROM content");
});

test("semua model bawaan lolos pemeriksaan GLB, model yang tidak lengkap ditolak dengan alasan", () => {
  const dir = new URL("../../public/models/", import.meta.url);
  for (const f of readdirSync(dir)) if (f.endsWith(".glb") && !f.startsWith("pack_")) checkGlb(readFileSync(new URL(f, dir)));
  const glb = (json: object) => { const j = Buffer.from(JSON.stringify(json)), h = Buffer.alloc(20); h.write("glTF"); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + j.length, 8); h.writeUInt32LE(j.length, 12); h.write("JSON", 16); return Buffer.concat([h, j]); };
  const mesh = (attributes: object, name = "print") => ({ materials: [{ name }], meshes: [{ primitives: [{ material: 0, attributes }] }], accessors: [{ count: 3 }] });
  checkGlb(glb(mesh({ POSITION: 0, TEXCOORD_0: 0 })));
  assert.throws(() => checkGlb(glb(mesh({ POSITION: 0 }))), /UV/);
  assert.throws(() => checkGlb(glb(mesh({ POSITION: 0 }, "kayu"))), /print/);
  assert.throws(() => checkGlb(glb({ ...mesh({ TEXCOORD_0: 0 }), images: [{ uri: "https://jahat.id/a.png" }] })), /di luar berkas/);
  assert.throws(() => checkGlb(glb({ ...mesh({ TEXCOORD_0: 0 }), extensionsRequired: ["KHR_draco_mesh_compression"] })), /kompresi/);
  assert.throws(() => checkGlb(glb({ ...mesh({ POSITION: 0, TEXCOORD_0: 0 }), accessors: [{ count: 9e6 }] })), /berat/);
  for (const b of [Buffer.from("bukan model"), Buffer.alloc(40), glb({}).subarray(0, 21)]) assert.throws(() => checkGlb(b));
});

test("tambah dengan stok awal, hapus hanya saat stok kosong, dan bisa dipulihkan", async () => {
  const src = (await catalog()).skus.find((s) => s.code === "mug")!, code = `hapus-${randomUUID().slice(0, 8)}`, v = { ...skuValues(src), name: "Produk hapus", base_hpp: 5000, publish_price: 0 };
  await assert.rejects(copySku(src.id, `${code}x`, v, -1), /Stok awal/);
  const { id } = await copySku(src.id, code, v, "40"), get = async () => (await catalog()).skus.find((s) => s.id === id)!;
  assert.deepEqual([(await get()).stock, (await get()).avg_cost], [40, 5000]);
  await assert.rejects(deleteSku(id), /stok 40 pcs/);
  await adjustStock(id, { kind: "OUT", qty: 40 }); await deleteSku(id);
  const gone = await get(); assert.ok(gone.deleted_at && !gone.is_active && gone.stock === null);
  await assert.rejects(deleteSku(id), /sudah dihapus/); await assert.rejects(saveSku(id, v), /sudah dihapus/); await assert.rejects(adjustStock(id, { kind: "COUNT", qty: 5 }), /tidak ditemukan/);
  await assert.rejects(copySku(src.id, code, v), /sudah dipakai/);
  await restoreSku(id); assert.ok(!(await get()).deleted_at && !(await get()).is_active); await assert.rejects(restoreSku(id), /tidak ditemukan/);
});

test("produk di pesanan yang baru dikunci tidak bisa dihapus; pesanan telantar tidak menahan selamanya", async () => {
  const src = (await catalog()).skus.find((s) => s.code === "mug")!, { id } = await copySku(src.id, `kunci-${randomUUID().slice(0, 8)}`, { ...skuValues(src), name: "Produk kunci" });
  const s = (await catalog()).skus.find((k) => k.id === id)!, user = randomUUID(); await query("INSERT INTO users (id) VALUES ($1)", [user]);
  const design: any = { main: "Uji", sub: "", mood: "luxury", pattern: "none", layout: "center", font: "serif", ink: "#1A1A1D", accent: "#D4AF37", productColor: "#EFECE6", monogram: false, qr: "", logo: null };
  const order = await createOrder(user, { segment: "WEDDING", budget: 900_000_000, qty: s.moq, targetDate: "2030-01-01", packaging: "POLY", items: [{ sku: s, technique: s.techniques[0]!.code, size: s.sizes[0]!.label, design }] });
  await tx((t) => move(t, order, "DRAFT", "PROOF_LOCKED"));
  await assert.rejects(deleteSku(id), /1 pesanan/);
  await query("UPDATE order_events SET created_at=NOW() - INTERVAL '4 days' WHERE order_id=$1", [order]); await deleteSku(id);
  const { loadConfig } = await import("./config.ts"); await loadConfig({ query }, process.env.DATA_DIR!); const { startPayment } = await import("./payments.ts");
  await assert.rejects(startPayment(order, "http://x"), /tidak tersedia/);
});
