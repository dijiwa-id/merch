import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

// "server-only" hanya dikenal oleh Next.js.
registerHooks({ resolve: (name, context, next) => (name === "server-only" ? { url: "data:text/javascript,", shortCircuit: true } : next(name, context)) });

// TEST_DATABASE_URL: jalankan juga terhadap PostgreSQL sungguhan (database kosong khusus uji).
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "djw-"));
process.on("exit", () => rmSync(process.env.DATA_DIR!, { recursive: true, force: true }));
process.env.MIDTRANS_SERVER_KEY = "kunci-uji";
process.env.N8N_WEBHOOK_URL = "";

const { query } = await import("./db.ts");
const { applyNotification, buyCredits, startPayment, syncPayments } = await import("./payments.ts");

const signed = (order_id: string, amount: number, transaction_status: string) => {
  const gross_amount = amount.toFixed(2);
  return { order_id, status_code: "200", gross_amount, transaction_status, signature_key: createHash("sha512").update(`${order_id}200${gross_amount}kunci-uji`).digest("hex") };
};
/** Midtrans tiruan: `paid` berisi tagihan yang sudah dibayar pelanggan. */
const paid = new Map<string, number>(), snap: any[] = [];
globalThis.fetch = (async (url: string, init: RequestInit) => {
  if (url.endsWith("/snap/v1/transactions")) { snap.push(JSON.parse(init.body as string)); return Response.json({ redirect_url: `https://snap/${snap.at(-1).transaction_details.order_id}` }); }
  const id = decodeURIComponent(url.split("/").at(-2)!);
  return Response.json(paid.has(id) ? signed(id, paid.get(id)!, "settlement") : { status_code: "404" });
}) as typeof fetch;

const user = randomUUID(), tag = user.slice(0, 8);
await query("INSERT INTO users (id) VALUES ($1)", [user]);
let n = 0;
const order = async (status = "PROOF_LOCKED") => {
  const id = randomUUID(), number = `T-${tag}-${++n}`;
  await query("INSERT INTO orders (id,order_number,user_id,segment,target_date,total_budget,total_price,qty,packaging,status) VALUES ($1,$2,$3,'WEDDING','2030-01-01',1001,1001,10,(SELECT code FROM packagings LIMIT 1),$4)", [id, number, user, status]);
  return { id, dp: `${number}-DP`, status: async () => (await query("SELECT status FROM orders WHERE id=$1", [id]))[0]!.status, bills: async () => Object.fromEntries((await query("SELECT gateway_id,status FROM payments WHERE order_id=$1", [id])).map((p) => [p.gateway_id, p.status])) };
};

test("DP dan pelunasan berjumlah tepat sama dengan total", async () => {
  const o = await order();
  await startPayment(o.id, "https://x");
  assert.equal(snap.at(-1).transaction_details.gross_amount, 501);
  assert.match(snap.at(-1).expiry.start_time, /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d \+0700$/);
  assert.equal((await applyNotification(signed(o.dp, 501, "settlement")))?.status, "DP_PAID");
  await query("UPDATE orders SET status='QC_APPROVED' WHERE id=$1", [o.id]);
  await startPayment(o.id, "https://x");
  assert.equal(snap.at(-1).transaction_details.gross_amount, 500);
});

test("notifikasi yang hilang tertangkap saat status ditanyakan", async () => {
  const o = await order();
  await startPayment(o.id, "https://x");
  assert.equal(await syncPayments({ orderId: o.id }), false);
  paid.set(o.dp, 501);
  assert.equal(await startPayment(o.id, "https://x"), `/orders/${o.id}`, "yang sudah bayar tidak ditagih lagi");
  assert.equal(await o.status(), "DP_PAID");
});

test("tagihan lama dan baru sama-sama dibayar: satu dihitung, satu dicatat dobel", async () => {
  const o = await order();
  await startPayment(o.id, "https://x");
  await applyNotification(signed(o.dp, 501, "expire"));
  await startPayment(o.id, "https://x");
  assert.deepEqual(await o.bills(), { [o.dp]: "EXPIRED", [`${o.dp}-2`]: "PENDING" });
  await Promise.all([applyNotification(signed(o.dp, 501, "settlement")), applyNotification(signed(`${o.dp}-2`, 501, "settlement"))]);
  assert.deepEqual(Object.values(await o.bills()).sort(), ["EXTRA", "PAID"]);
  assert.equal(await o.status(), "DP_PAID");
  await applyNotification(signed(o.dp, 501, "settlement"));
  assert.deepEqual(Object.values(await o.bills()).sort(), ["EXTRA", "PAID"]);
});

test("tanda tangan, nominal, dan kartu ditolak", async () => {
  const o = await order();
  await startPayment(o.id, "https://x");
  await assert.rejects(applyNotification({ ...signed(o.dp, 501, "settlement"), gross_amount: "1.00" }), /Tanda tangan/);
  await assert.rejects(applyNotification(signed(o.dp, 1, "settlement")), /Nominal/);
  await applyNotification(signed(o.dp, 501, "deny"));
  assert.deepEqual(await o.bills(), { [o.dp]: "PENDING" });
  assert.equal(await o.status(), "PROOF_LOCKED");
});

test("kredit AI bertambah sekali walau webhook dan pengecekan datang bersamaan", async () => {
  const credits = async () => (await query("SELECT credits FROM users WHERE id=$1", [user]))[0]!.credits;
  const before = await credits();
  await buyCredits({ id: user, profile: null }, "kecil", "https://x");
  const { order_id, gross_amount } = snap.at(-1).transaction_details;
  paid.set(order_id, gross_amount);
  await Promise.all([syncPayments({ userId: user }), applyNotification(signed(order_id, gross_amount, "settlement"))]);
  assert.equal(await credits(), before + 20);
});
