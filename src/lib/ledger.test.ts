import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { ACCOUNTS, CATEGORIES, periodOf, profit, type Balances } from "./accounts.ts";
import { LEGAL } from "./legal.ts";
import { addDays, today } from "./pricing.ts";

registerHooks({ resolve: (name, context, next) => (name === "server-only" ? { url: "data:text/javascript,", shortCircuit: true } : next(name, context)) });
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "djw-"));
process.on("exit", () => rmSync(process.env.DATA_DIR!, { recursive: true, force: true }));

const { query, tx } = await import("./db.ts");
const { adjustStock, copySku, saveSku, skuValues } = await import("./inventory.ts");
const { cancelOrder, catalog, createOrder, markRefunded, move, refundsDue } = await import("./orders.ts");
const { closeCost, createBill, updateBill } = await import("./bills.ts");
const { balanceSheet, balances, cashFlow, journal, orderCosts, syncLedger } = await import("./ledger.ts");

const NOW = today(), user = randomUUID();
await query("INSERT INTO users (id) VALUES ($1)", [user]);
const tumbler = (await catalog()).skus.find((s) => s.code === "tumbler")!;
const product = async () => (await copySku(tumbler.id, `uji-${randomUUID().slice(0, 8)}`, { ...skuValues(tumbler), base_hpp: 10_000 })).id;
const sku = async (id: string) => (await catalog()).skus.find((s) => s.id === id)!;
/** Perubahan saldo akun akibat `fn`; database PostgreSQL uji bisa sudah berisi data tes lain. */
async function effect(fn: () => Promise<unknown>) {
  await syncLedger();
  const a = await balances(null, NOW);
  await fn();
  await syncLedger(); await syncLedger(); // kedua kali tidak boleh menjurnal ulang
  const b = await balances(null, NOW);
  const sheet = await balanceSheet(NOW);
  assert.ok(sheet.balanced, JSON.stringify(sheet.totals));
  return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, Math.round(((b[k] ?? 0) - (a[k] ?? 0)) * 100) / 100]).filter(([, n]) => n)) as Balances;
}
const design: any = { main: "Uji", sub: "", mood: "luxury", pattern: "none", layout: "center", font: "serif", ink: "#1A1A1D", accent: "#D4AF37", productColor: "#EFECE6", monogram: false, qr: "", logo: null };
const order = async (id: string, qty: number) => {
  const s = await sku(id), o = await createOrder(user, { segment: "WEDDING", budget: 900_000_000, qty, targetDate: "2030-01-01", packaging: "POLY", items: [{ sku: s, technique: s.techniques[0]!.code, size: s.sizes[0]!.label, design }] });
  await query("UPDATE orders SET status='PROOF_LOCKED' WHERE id=$1", [o]);
  return { id: o, price: (await query("SELECT total_price AS n FROM orders WHERE id=$1", [o]))[0]!.n as number };
};
const pay = (orderId: string, kind: string, amount: number, status = "PAID") => query("INSERT INTO payments (id,order_id,kind,gateway_id,amount,status,paid_at) VALUES ($1::uuid,$2,$3,$1::text,$4,$5,NOW())", [randomUUID(), orderId, kind, amount, status]);
const step = (id: string, from: any, to: any) => tx((t) => move(t, id, from, to));

test("satu pesanan dari DP sampai biaya ditutup", async () => {
  const id = await product();
  assert.deepEqual(await effect(() => adjustStock(id, { kind: "COUNT", qty: 100 })), { "1-1200": 1_000_000, "3-1000": -1_000_000 });
  // Rata-rata bergerak: 100 x 10.000 dan 300 x 14.000 menjadi 13.000.
  assert.deepEqual(await effect(() => createBill({ category: "STOCK", sku_id: id, vendor: "PT Uji", qty: 300, unit_cost: 14_000, paid: false, due_date: addDays(NOW, 30) })), { "1-1200": 4_200_000, "2-1100": -4_200_000 });
  assert.equal((await sku(id)).avg_cost, 13_000);
  const o = await order(id, 200), dp = Math.ceil(o.price / 2);
  const used = 400;
  const down = await effect(async () => { await pay(o.id, "DP", dp); await step(o.id, "PROOF_LOCKED", "DP_PAID"); });
  const left = (await sku(id)).stock!, goods = (used - left) * 13_000;
  assert.deepEqual(down, { "1-1000": dp, "1-1200": -goods, "1-1300": goods, "2-1000": -dp }, "DP adalah kewajiban, bukan pendapatan");
  await query("UPDATE orders SET status='FINAL_PAID' WHERE id=$1", [o.id]);
  await pay(o.id, "FINAL", o.price - dp);
  assert.equal((await effect(() => createBill({ category: "ORDER", order_id: o.id, vendor: "Cetak Uji", amount: 500_000 })))["1-1000"], -500_000);
  const sent = await effect(() => step(o.id, "FINAL_PAID", "DISPATCHED")), [row] = (await orderCosts("OPEN")).filter((x) => x.id === o.id);
  assert.deepEqual([sent["2-1000"], sent["4-1000"], sent["5-1000"], sent["1-1300"]], [o.price, -o.price, row!.total_cost, -row!.total_cost]);
  assert.equal(row!.actual, goods + 500_000);
  const closed = await effect(() => closeCost(o.id)), gap = row!.actual - row!.total_cost;
  assert.deepEqual(closed, { "5-1200": gap, "1-1300": -gap });
  await assert.rejects(closeCost(o.id), /sekali/);
  await assert.rejects(createBill({ category: "ORDER", order_id: o.id, vendor: "Telat", amount: 1 }), /ditutup/);
});

test("nilai persediaan selalu sama dengan stok kali rata-rata, juga saat stok minus", async () => {
  const id = await product(), worth = async () => { const s = await sku(id); return Math.round((s.stock ?? 0) * (s.avg_cost ?? 0) * 100) / 100; };
  const e = await effect(async () => {
    await adjustStock(id, { kind: "COUNT", qty: 7 });
    await createBill({ category: "STOCK", sku_id: id, vendor: "PT Uji", qty: 3, unit_cost: 9_999 });
    await adjustStock(id, { kind: "OUT", qty: 4 });
    await query("UPDATE skus SET moq=1 WHERE id=$1", [id]);
    const two = [await order(id, 4), await order(id, 4)];
    for (const o of two) await step(o.id, "PROOF_LOCKED", "DP_PAID");
    assert.ok((await sku(id)).stock! < 0);
    await createBill({ category: "STOCK", sku_id: id, vendor: "PT Uji", qty: 50, unit_cost: 12_345 });
    await adjustStock(id, { kind: "COUNT", qty: 40 });
  });
  assert.equal(e["1-1200"], await worth());
  const off = await effect(() => adjustStock(id, { kind: "OFF" }));
  assert.equal(off["1-1200"], -e["1-1200"]!);
  assert.equal((await sku(id)).stock, null);
  await assert.rejects(createBill({ category: "STOCK", sku_id: id, vendor: "PT Uji", qty: 5, unit_cost: 100 }), /lacak/);
});

test("membatalkan pembelian mengembalikan semua akun", async () => {
  const id = await product();
  await adjustStock(id, { kind: "COUNT", qty: 10 });
  const net = await effect(async () => {
    for (const paid of [true, false]) {
      const { id: bill } = await createBill({ category: "STOCK", sku_id: id, vendor: "PT Uji", qty: 20, unit_cost: 10_000, paid, due_date: NOW });
      await syncLedger();
      await updateBill(bill, { action: "void" });
      await assert.rejects(updateBill(bill, { action: "pay" }), /dibatalkan/);
    }
    const { id: rent } = await createBill({ category: "RENT", amount: 75_000, paid: false, due_date: NOW });
    await updateBill(rent, { action: "pay" }); await assert.rejects(updateBill(rent, { action: "pay" }), /lunas/); await updateBill(rent, { action: "void" });
  });
  assert.deepEqual(net, {});
  assert.equal((await sku(id)).stock, 10);
  const { id: gone } = await createBill({ category: "STOCK", sku_id: id, vendor: "PT Uji", qty: 5, unit_cost: 10_000 });
  await adjustStock(id, { kind: "OUT", qty: 14 });
  await assert.rejects(updateBill(gone, { action: "void" }), /terpakai/);
});

test("setiap kategori seimbang, dan arus kas sama dengan perubahan kas", async () => {
  await syncLedger();
  const before = await cashFlow(NOW, NOW);
  const e = await effect(async () => { for (const category of Object.keys(CATEGORIES)) if (!["STOCK", "ORDER"].includes(category)) await createBill({ category, vendor: "Uji", amount: 1_000, period: NOW.slice(0, 7) }); });
  assert.ok(Object.keys(e).every((a) => a in ACCOUNTS));
  assert.equal(e["1-1000"], (await cashFlow(NOW, NOW)).change - before.change);
  assert.equal(e["1-2900"], -1_000);
  assert.ok((await journal(NOW, NOW, "1-1000", 5)).every((r) => r.account === "1-1000"));
});

test("pembayaran dobel menjadi kewajiban sampai dikembalikan", async () => {
  const o = await order(await product(), 100);
  assert.deepEqual(await effect(() => pay(o.id, "DP", 5_000, "EXTRA")), { "1-1000": 5_000, "2-1200": -5_000 });
  assert.deepEqual(await effect(() => query("UPDATE payments SET status='REFUNDED', refunded_at=NOW() WHERE order_id=$1", [o.id])), { "1-1000": -5_000, "2-1200": 5_000 });
});

test("pesanan batal: uang muka terbagi menjadi biaya dan utang ke pelanggan, PPN dibalik, stok kembali", async () => {
  const id = await product(), stock = async () => (await sku(id)).stock;
  await adjustStock(id, { kind: "COUNT", qty: 1_000 });
  const begin = async (status: string) => {
    const o = await order(id, 200), dp = Math.ceil(o.price / 2);
    await query("UPDATE orders SET terms=$2 WHERE id=$1", [o.id, JSON.stringify({ legal: LEGAL })]);
    await pay(o.id, "DP", dp); await query("UPDATE payments SET ppn=1000 WHERE order_id=$1", [o.id]);
    await step(o.id, "PROOF_LOCKED", "DP_PAID"); await syncLedger();
    await query("UPDATE orders SET status=$2 WHERE id=$1", [o.id, status]);
    return { ...o, dp };
  };
  const cancel = (o: string, status: string, fee: number) => cancelOrder(o, { status, fee, note: "Uji batal" });

  const a = await begin("PREFLIGHT"), used = 1_000 - (await stock())!;
  assert.deepEqual(await effect(() => cancel(a.id, "PREFLIGHT", 50_000)), { "2-1000": a.dp - 1_000, "2-1300": 1_000, "4-1200": -50_000, "2-1200": 50_000 - a.dp, "1-1200": used * 10_000, "1-1300": -used * 10_000 });
  assert.equal(await stock(), 1_000);
  assert.equal((await refundsDue()).find((r) => r.id === a.id)?.amount, a.dp - 50_000);
  assert.deepEqual(await effect(() => markRefunded(a.id)), { "1-1000": 50_000 - a.dp, "2-1200": a.dp - 50_000 });
  await assert.rejects(markRefunded(a.id), /Tidak ada pengembalian/);

  // Sudah naik mesin: barangnya tidak kembali dan menjadi rugi saat biaya ditutup.
  const b = await begin("PRODUCTION"), lost = 1_000 - (await stock())!;
  await cancel(b.id, "PRODUCTION", 0);
  assert.equal(await stock(), 1_000 - lost);
  const [cost] = (await orderCosts("OPEN")).filter((x) => x.id === b.id);
  assert.deepEqual([cost!.total_price, cost!.total_cost], [0, 0]);
  assert.deepEqual(await effect(() => closeCost(b.id)), { "5-1200": lost * 10_000, "1-1300": -lost * 10_000 });

  // Belum bayar: tidak ada jurnal, dan DP yang masuk belakangan dikembalikan penuh sebagai kelebihan bayar.
  const c = await order(id, 200);
  assert.deepEqual(await effect(() => cancel(c.id, "PROOF_LOCKED", 0)), {});
  assert.ok(!(await orderCosts("OPEN")).some((x) => x.id === c.id));
});

test("isian yang merusak pembukuan ditolak", async () => {
  const good = { category: "RENT", amount: 1_000 };
  for (const salah of [{ category: "x" }, { amount: 0 }, { amount: 1.5 }, { amount: -5 }, { date: addDays(NOW, 1) }, { date: "1999-01-01" }, { paid: false }, { paid: false, due_date: addDays(NOW, -1) }, { category: "SUPPLIES", vendor: "" }, { category: "ORDER", vendor: "PT", order_id: randomUUID() }])
    await assert.rejects(createBill({ ...good, ...salah }), JSON.stringify(salah));
});

test("harga publish menentukan harga di jumlah minimal dan tidak bisa di bawah margin minimal", async () => {
  const { quote } = await import("./pricing.ts"), id = await product(), v = skuValues(await sku(id));
  const at = async (qty: number, over = {}) => { const s = { ...(await sku(id)), ...over }; return quote([{ sku: s, technique: s.techniques[0]!.code, size: s.sizes[0]!.label }], { code: "", name: "", hpp: 0 }, qty); };
  await assert.rejects(saveSku(id, { ...v, publish_price: 11_000 }), /terlalu rendah/);
  for (const publish_price of [150_000, 149_900]) for (const moq of [50, 100, 300]) { await saveSku(id, { ...v, moq, publish_price }); assert.equal((await at(moq)).perUnit, publish_price); }
  assert.ok((await at(500)).perUnit < 149_900);
  assert.ok((await at(300, { base_hpp: 200_000 })).marginPct >= 30 - 1e-9, "harga dasar naik: margin minimal tetap terjaga");
});

test("periode dan pembandingnya sama panjang", () => {
  assert.deepEqual(periodOf({}, "2027-03-31"), { id: "month", from: "2027-03-01", to: "2027-03-31", before: { from: "2027-02-01", to: "2027-02-28" } });
  assert.deepEqual(periodOf({ p: "last" }, "2027-01-15"), { id: "last", from: "2026-12-01", to: "2026-12-31", before: { from: "2026-11-01", to: "2026-11-30" } });
  assert.deepEqual(periodOf({ p: "custom", from: "2027-01-10", to: "2027-01-12" }, "2027-02-01").before, { from: "2027-01-07", to: "2027-01-09" });
  assert.equal(periodOf({ p: "custom", from: "2027-02-31", to: "x" }, "2027-02-01").id, "month");
  assert.deepEqual(profit({ "4-1000": -100, "5-1000": 40, "6-1000": 10, "7-1000": 5 }), { revenue: 100, cogs: 40, gross: 60, expense: 10, before: 50, tax: 5, net: 45 });
});

test("PPN: harga, pembagian DP, jurnal, dan setoran", async () => {
  const { saveTax, taxReport } = await import("./taxes.ts"), { ppnInside, ppnOf } = await import("./tax.ts");
  const on = { pkp: true, rate: 12, base: "11/12", income: "NONE", income_rate: 0.5, withhold: true };
  await assert.rejects(saveTax(on), /NPWP/);
  await query("INSERT INTO tax_settings (value) VALUES ($1)", [JSON.stringify({ pkp: true, rate: 12, num: 11, den: 12, income: "FINAL", income_rate: 0.5, withhold: true })]);
  try {
    const tax = (await catalog()).tax;
    assert.equal(ppnOf(1_000_000, tax), 110_000); assert.equal(ppnInside(1_110_000, tax), 110_000);
    const id = await product(), s = await sku(id), { quote } = await import("./pricing.ts"), lines = [{ sku: s, technique: s.techniques[0]!.code, size: s.sizes[0]!.label }], box = (await catalog()).packagings.find((p) => p.code === "POLY")!;
    const plain = quote(lines, box, 200), q = quote(lines, box, 200, tax);
    assert.deepEqual([q.total - q.ppn, q.marginPct, q.ppn], [plain.total, plain.marginPct, Math.round(plain.total * 0.11)], "margin tidak termakan PPN");
    const o = await order(id, 200);
    assert.equal(o.price, q.total);
    await query("UPDATE orders SET ppn=$2 WHERE id=$1", [o.id, q.ppn]);
    const { startPayment, simulatePaid } = await import("./payments.ts");
    const cash = async () => simulatePaid((await startPayment(o.id, "http://x")).split("/").pop()!);
    const dp = await effect(cash);
    await query("UPDATE orders SET status='QC_APPROVED' WHERE id=$1", [o.id]);
    const rest = await effect(cash);
    assert.equal(dp["2-1300"]! + rest["2-1300"]!, -q.ppn); assert.equal(dp["1-1000"]! + rest["1-1000"]!, q.total);
    const sent = await effect(() => step(o.id, "FINAL_PAID", "DISPATCHED"));
    assert.deepEqual([sent["4-1000"], sent["2-1000"]], [-plain.total, plain.total]);
    // Vendor: PPN masuk ke piutang pajak, potongan PPh mengurangi yang dibayar.
    const bill = { category: "ORDER", order_id: o.id, vendor: "PT Cetak", amount: 1_000_000, ppn: 110_000, tax_invoice: "0400 2600 1234 56789", pph: 20_000, pph_kind: "23" };
    for (const salah of [{ tax_invoice: "" }, { ppn: 500_000 }, { pph_kind: "x" }, { pph: 900_000 }]) await assert.rejects(createBill({ ...bill, ...salah }));
    let b = "";
    assert.deepEqual(await effect(async () => { b = (await createBill(bill)).id; }), { "1-1000": -1_090_000, "1-1300": 1_000_000, "1-1400": 110_000, "2-1400": -20_000 });
    const month = NOW.slice(0, 7), before = (await taxReport(NOW)).rows.at(-1)!;
    assert.equal(before.month, month);
    assert.equal((await effect(() => createBill({ category: "PPN_PAY", amount: 50_000, period: month })))["2-1300"], 50_000);
    const after = (await taxReport(NOW)).rows.at(-1)!;
    assert.deepEqual([after.ppn, after.out, before.left.ppn - after.left.ppn], [before.ppn, before.out, 50_000], "setoran tidak mengubah pajak yang timbul");
    await assert.rejects(createBill({ category: "PPN_PAY", amount: 1, period: "2026-13" }));
    assert.deepEqual(await effect(() => updateBill(b, { action: "void" })), { "1-1000": 1_090_000, "1-1300": -1_000_000, "1-1400": -110_000, "2-1400": 20_000 });
  } finally { await query("DELETE FROM tax_settings"); }
  await assert.rejects(createBill({ category: "RENT", amount: 1_000_000, ppn: 110_000, tax_invoice: "0400260012345678" }), /PKP/);
});

test("rekap pajak: kompensasi PPN, omzet bebas PPh, dan jatuh tempo", async () => {
  const { NO_TAX, deadlines, taxRows } = await import("./tax.ts"), none = { PPN_PAY: {}, PPH_PAY: {}, PPH_FINAL: {} };
  const m = (month: string, sales: number, out = 0, masuk = 0) => ({ month, sales, out, in: masuk, held: 0 });
  const r = taxRows([m("2026-11", 400e6, 10, 30), m("2026-12", 300e6, 50, 10), m("2027-01", 100e6)], { ...none, PPN_PAY: { "2026-12": 5 } }, { ...NO_TAX, income: "FINAL_OP" });
  assert.deepEqual(r.map((x) => [x.ppn, x.carry, x.taxable, x.income]), [[0, 20, 0, 0], [20, 0, 200e6, 1e6], [0, 0, 0, 0]]);
  assert.equal(r[1]!.left.ppn, 15);
  assert.equal(taxRows([m("2027-01", 100e6)], none, { ...NO_TAX, income: "FINAL" })[0]!.income, 500_000);
  assert.deepEqual(deadlines("2026-12"), { pph: "2027-01-15", ppn: "2027-01-31" }); assert.deepEqual(deadlines("2027-01"), { pph: "2027-02-15", ppn: "2027-02-28" });
});
