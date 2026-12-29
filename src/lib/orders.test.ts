import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { LEGAL } from "./legal.ts";

registerHooks({ resolve: (name, context, next) => (name === "server-only" ? { url: "data:text/javascript,", shortCircuit: true } : next(name, context)) });
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "djw-"));
process.on("exit", () => rmSync(process.env.DATA_DIR!, { recursive: true, force: true }));

const { query, tx } = await import("./db.ts");
const { cancelOrder, catalog, createOrder, lockProof, move, opsAdvance, orderView, patchOrder } = await import("./orders.ts");

const [user, other] = [randomUUID(), randomUUID()];
for (const id of [user, other]) await query("INSERT INTO users (id) VALUES ($1)", [id]);
const sku = (await catalog()).skus.find((s) => s.code === "tumbler")!;
const design: any = { main: "Raka & Dinda", sub: "", mood: "luxury", pattern: "none", layout: "center", font: "serif", ink: "#1A1A1D", accent: "#D4AF37", productColor: "#EFECE6", monogram: false, qr: "", logo: null };
const create = (over = {}) => createOrder(user, { segment: "WEDDING", budget: 900_000_000, qty: 200, targetDate: "2030-01-01", packaging: "POLY", items: [{ sku, technique: sku.techniques[0]!.code, size: sku.sizes[0]!.label, design: { ...design, ...over } }] });
const proof = async (id: string, over = {}) => {
  const { order: o, total } = await orderView(id);
  return { rev: o.rev, total, contact: { name: "Uji", phone: "+628120000000", ship: { street: "Jl. Uji 1", district: "Coblong", city: "Bandung", province: "Jawa Barat", postal: "40132", map: "" } as any, npwp: null }, terms: { by: "Uji", version: "1", items: [], statements: [], legal: LEGAL }, files: o.items.map((i) => ({ itemId: i.id, mockup: randomUUID(), print: randomUUID() })), ...over };
};
const row = async (id: string) => (await query("SELECT * FROM orders WHERE id=$1", [id]))[0]!;
const locked = async () => { const id = await create(); await lockProof(id, user, await proof(id)); return id; };

test("mengubah pesanan: hanya pemiliknya, harga dihitung server, dan rev naik", async () => {
  const id = await create(), before = await orderView(id);
  await assert.rejects(patchOrder(id, other, { qty: 300 }), /tidak ditemukan/);
  await assert.rejects(patchOrder(id, user, { qty: 1 }), /minimal/);
  await assert.rejects(patchOrder(id, user, { items: [{ id: randomUUID(), size: "x" }] }), /Item tidak ditemukan/);
  assert.equal((await row(id)).rev, 0, "penolakan tidak menyimpan apa pun");
  const v = await patchOrder(id, user, { qty: 300, total_price: 1 });
  assert.deepEqual([v.order.qty, v.order.status, v.order.rev], [300, "DESIGNING", 1]);
  assert.ok(v.total > before.total);
  assert.equal((await row(id)).total_price, v.total);
});

test("mengunci proof menolak versi basi, harga lain, budget, tanggal, dan isi yang belum lengkap", async () => {
  const id = await create(), good = await proof(id), total = good.total;
  await assert.rejects(lockProof(id, other, good), /tidak ditemukan/);
  await assert.rejects(lockProof(id, user, { ...good, rev: 9 }), /Desain berubah/);
  await assert.rejects(lockProof(id, user, { ...good, total: total - 1 }), /Harga atau pajak berubah/);
  await assert.rejects(lockProof(id, user, { ...good, files: [] }), /belum lengkap/);
  const change = async (set: string, value: unknown, error: RegExp) => { const old = (await row(id))[set]; await query(`UPDATE orders SET ${set}=$2 WHERE id=$1`, [id, value]); await assert.rejects(lockProof(id, user, good), error); await query(`UPDATE orders SET ${set}=$2 WHERE id=$1`, [id, old]); };
  await change("total_budget", total - 1, /melebihi budget/);
  await change("target_date", "2020-01-01", /Antrean mesin/);
  const empty = await create({ main: " " });
  await assert.rejects(lockProof(empty, user, await proof(empty)), /tanpa teks/);
  assert.equal((await query("SELECT 1 FROM design_proofs WHERE order_id=$1", [id])).length, 0);
  // Klik ganda: tepat satu yang mengunci.
  const twice = await Promise.allSettled([lockProof(id, user, good), lockProof(id, user, good)]), o = await row(id);
  assert.deepEqual(twice.map((r) => r.status).sort(), ["fulfilled", "rejected"]);
  assert.deepEqual([o.status, o.total_price, o.contact_name], ["PROOF_LOCKED", total, "Uji"]);
  assert.ok(o.total_cost > 0 && o.total_cost < total);
  await assert.rejects(patchOrder(id, user, { qty: 300 }), /terkunci/);
});

test("tahap produksi tidak bisa dilompati, dan tiap tahap menuntut buktinya", async () => {
  const id = await locked(), go = (to: string, b = {}) => opsAdvance(id, { to, ...b });
  await assert.rejects(go("PREFLIGHT"), /sudah berubah/, "belum DP");
  await tx((t) => move(t, id, "PROOF_LOCKED", "DP_PAID"));
  await assert.rejects(go("PRODUCTION"), /sudah berubah/);
  await go("PREFLIGHT");
  await query("UPDATE design_proofs SET qa_score=10 WHERE order_id=$1", [id]);
  await assert.rejects(go("PRODUCTION"), /alasan override/);
  await go("PRODUCTION", { note: "sudah dicek manual" });
  await assert.rejects(go("QC_APPROVED"), /foto QC/);
  assert.equal((await row(id)).status, "PRODUCTION");
});

test("pembatalan mengikuti ketentuan yang disetujui dan menghentikan pekerjaan", async () => {
  const id = await locked(), total = (await row(id)).total_price, dp = Math.ceil(total / 2), max = Math.floor(total * 0.1), note = "Acara diundur";
  await assert.rejects(cancelOrder(await create(), { status: "DRAFT", fee: 0, note }), /setelah proof dikunci/);
  await query("INSERT INTO payments (id,order_id,kind,gateway_id,amount,status,paid_at) VALUES ($1::uuid,$2,'DP',$1::text,$3,'PAID',NOW())", [randomUUID(), id, dp]);
  await tx((t) => move(t, id, "PROOF_LOCKED", "DP_PAID"));
  const load = async () => (await catalog()).capacity[sku.techniques[0]!.code]!.backlog, busy = await load();
  await assert.rejects(cancelOrder(id, { status: "PROOF_LOCKED", fee: 0, note }), /sudah berubah/, "layar yang basi");
  await assert.rejects(cancelOrder(id, { status: "DP_PAID", fee: max + 1, note }), /Biaya pembatalan/);
  await assert.rejects(cancelOrder(id, { status: "DP_PAID", fee: max, note: "" }), /Alasan/);
  await cancelOrder(id, { status: "DP_PAID", fee: max, note, by: "Uji" });
  assert.equal((await row(id)).status, "CANCELLED");
  assert.equal(await load(), busy - 200, "antrean mesin kembali longgar");
  assert.equal((await query("SELECT 1 FROM tasks WHERE order_id=$1 AND NOT archived AND status<>'DONE'", [id])).length, 0);
  await assert.rejects(cancelOrder(id, { status: "CANCELLED", fee: 0, note }), /setelah proof dikunci/);
  await assert.rejects(opsAdvance(id, { to: "PREFLIGHT" }), /sudah berubah/);
  const sent = await locked(); await query("UPDATE orders SET status='DISPATCHED' WHERE id=$1", [sent]);
  await assert.rejects(cancelOrder(sent, { status: "DISPATCHED", fee: 0, note }), /sebelum barang dikirim/);
});
