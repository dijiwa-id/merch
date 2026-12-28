import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

registerHooks({ resolve: (name, context, next) => (name === "server-only" ? { url: "data:text/javascript,", shortCircuit: true } : next(name, context)) });
const dir = (process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "djw-")));
Object.assign(process.env, { DATABASE_URL: process.env.TEST_DATABASE_URL ?? "", SETTINGS_KEY: "", MIDTRANS_SERVER_KEY: "", MIDTRANS_PRODUCTION: "", GEMINI_API_KEY: "kunci-dari-env-1234", PAYMENT_SIMULATE: "1" });
process.on("exit", () => rmSync(dir, { recursive: true, force: true }));

const { query } = await import("./db.ts");
const { cfg, loadConfig } = await import("./config.ts");
const { payMode, simulated } = await import("./payments.ts");
const { resetService, saveService, serviceViews } = await import("./services.ts");
await query("DELETE FROM settings");

const KEY = "Mid-server-rahasia-9876";
let status = 404;
const calls: string[] = [];
globalThis.fetch = (async (url: any) => { calls.push(String(url)); return Response.json({ status_code: String(status) }, { status }); }) as typeof fetch;
const midtrans = (over = {}) => saveService("midtrans", { MIDTRANS_SERVER_KEY: KEY, MIDTRANS_PRODUCTION: false, ...over });

test("kunci ditolak penyedia tidak disimpan; yang diterima terenkripsi dan tidak pernah dikirim ke browser", async () => {
  status = 401; await assert.rejects(midtrans(), /menolak/);
  assert.equal(cfg("MIDTRANS_SERVER_KEY"), "");
  status = 404; await midtrans();
  assert.equal(cfg("MIDTRANS_SERVER_KEY"), KEY);
  assert.match(calls.at(-1)!, /api\.sandbox\.midtrans/);
  assert.ok(!JSON.stringify(await query("SELECT * FROM settings")).includes(KEY));
  assert.ok(!JSON.stringify(serviceViews()).includes("rahasia") && JSON.stringify(serviceViews()).includes("••••9876"));
  await assert.rejects(midtrans({ MIDTRANS_SERVER_KEY: "ada spasi di sini" }), /tidak valid/);
  await assert.rejects(saveService("n8n", { N8N_WEBHOOK_URL: "file:///etc/passwd" }), /tidak valid/);
});

test("ganti mode membatalkan tagihan terbuka, dan kolom kosong memakai kunci lama", async () => {
  const user = randomUUID(), bill = randomUUID();
  await query("INSERT INTO users (id) VALUES ($1)", [user]);
  await query("INSERT INTO payments (id,user_id,kind,credits,gateway_id,amount) VALUES ($1,$2,'CREDIT',20,$3,29000)", [bill, user, bill]);
  const state = async () => (await query<{ status: string }>("SELECT status FROM payments WHERE id=$1", [bill]))[0]!.status;
  await midtrans({ MIDTRANS_SERVER_KEY: "" }); assert.equal(await state(), "PENDING");
  await midtrans({ MIDTRANS_SERVER_KEY: "", MIDTRANS_PRODUCTION: true });
  assert.deepEqual([payMode(), cfg("MIDTRANS_SERVER_KEY"), await state()], ["live", KEY, "EXPIRED"]);
});

test("kunci enkripsi yang hilang tidak pernah membuka pembayaran simulasi", async () => {
  writeFileSync(path.join(dir, "settings.key"), "0".repeat(64));
  await loadConfig({ query }, dir);
  assert.deepEqual([simulated(), payMode(), serviceViews()[0]!.source], [false, "off", "broken"]);
  await resetService("midtrans"); assert.equal(payMode(), "simulated");
});

test("isi .env dipakai sampai diganti, dan kembali setelah dihapus", async () => {
  assert.equal(cfg("GEMINI_API_KEY"), "kunci-dari-env-1234");
  status = 200; await saveService("gemini", { GEMINI_API_KEY: "kunci-baru-5678" }); assert.equal(cfg("GEMINI_API_KEY"), "kunci-baru-5678");
  await resetService("gemini"); assert.equal(cfg("GEMINI_API_KEY"), "kunci-dari-env-1234");
});
