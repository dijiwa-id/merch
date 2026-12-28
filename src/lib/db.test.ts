import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

const url = process.env.TEST_DATABASE_URL ?? "";
Object.assign(process.env, { DATABASE_URL: url, DATA_DIR: mkdtempSync(path.join(tmpdir(), "djw-db-")) });
const { query, tx } = await import("./db.ts");

test("database yang memutus koneksi di tengah transaksi hanya menggagalkan transaksi itu", { skip: !url && "butuh TEST_DATABASE_URL" }, async () => {
  await assert.rejects(tx(async (t) => {
    const [me] = await t.query<{ pid: number }>("SELECT pg_backend_pid() AS pid");
    await query("SELECT pg_terminate_backend($1)", [me!.pid]);
    await new Promise((r) => setTimeout(r, 200));
    await t.query("SELECT 1");
  }));
  assert.equal((await tx((t) => t.query<{ n: number }>("SELECT 1 AS n")))[0]!.n, 1);
});
test("transaksi yang gagal dibatalkan, dan galat aslinya sampai ke pemanggil", async () => {
  await assert.rejects(tx(async (t) => {
    await t.query("INSERT INTO packagings VALUES ('uji-batal','Uji',1)");
    throw new Error("sengaja");
  }), /sengaja/);
  assert.equal((await query("SELECT 1 FROM packagings WHERE code='uji-batal'")).length, 0);
});
