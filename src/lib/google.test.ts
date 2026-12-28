import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

const jar = ((globalThis as any).__jar = new Map<string, string>());
const FAKE: Record<string, string> = { "server-only": "", "next/headers": "const j = globalThis.__jar; export const cookies = async () => ({ get: (k) => (j.has(k) ? { value: j.get(k) } : undefined), set: (k, v) => { v ? j.set(k, v) : j.delete(k); }, delete: (k) => { j.delete(k); } }); export const headers = async () => new Headers()", "next/navigation": "export const redirect = () => {}" };
registerHooks({ resolve: (name, context, next) => (name in FAKE ? { url: `data:text/javascript,${encodeURIComponent(FAKE[name]!)}`, shortCircuit: true } : next(name, context)) });
const ID = "123-uji.apps.googleusercontent.com", dir = mkdtempSync(path.join(tmpdir(), "djw-"));
Object.assign(process.env, { DATABASE_URL: process.env.TEST_DATABASE_URL ?? "", DATA_DIR: dir, GOOGLE_CLIENT_ID: ID, GOOGLE_CLIENT_SECRET: "rahasia-uji" });
process.on("exit", () => rmSync(dir, { recursive: true, force: true }));
const { query } = await import("./db.ts");
const { changePassword, login, register, updateProfile } = await import("./account.ts");
const { finishGoogle, identity, startGoogle } = await import("./google.ts");
const { getUser } = await import("./session.ts");
await query("DELETE FROM settings WHERE key LIKE 'GOOGLE%'");

const tag = randomUUID().slice(0, 8), O = "http://localhost:3000", mail = (n: string) => `${n}${tag}@gmail.com`;
const data = (email: string) => ({ name: "Uji Klien", phone: "+6281234567890", email, company: "", address: "" });
let sent = new URLSearchParams();
/** Satu putaran penuh: mulai, pilih akun, kembali. `over` mengubah isi token dari Google. */
const google = async (n: string, next = "/orders", over: object = {}, state?: string) => {
  const url = new URL(await startGoogle(O, next)), q = url.searchParams;
  globalThis.fetch = (async (_: string, init: any) => { sent = init.body; const c = { iss: "https://accounts.google.com", aud: ID, exp: Date.now() / 1000 + 600, nonce: q.get("nonce"), sub: `sub-${n}-${tag}`, email: mail(n), email_verified: true, name: "Nama Google", ...over }; return Response.json({ id_token: `x.${Buffer.from(JSON.stringify(c)).toString("base64url")}.x` }); }) as typeof fetch;
  return finishGoogle(O, new URLSearchParams({ state: state ?? q.get("state")!, code: "kode" }));
};
const sessions = async (email: string) => (await query<{ n: number }>("SELECT COUNT(*)::int AS n FROM sessions s JOIN users u ON u.id=s.user_id WHERE u.email=$1", [email]))[0]!.n;

test("akun baru: identitas dari Google, lalu lengkapi data; masuk lagi langsung ke akun yang sama", async () => {
  jar.clear();
  assert.equal(await google("a", "/finance"), "/signup?next=%2Ffinance"); assert.ok(sent.get("code_verifier") && sent.get("redirect_uri") === `${O}/api/v1/auth/google/callback`);
  const guest = (await getUser())!; assert.deepEqual([guest.profile, guest.google?.email], [null, mail("a")]);
  await register(data(mail("a")), null, "v1");
  const me = (await getUser())!; assert.deepEqual([me.id, me.verified, me.has_password], [guest.id, true, false]);
  await updateProfile(me.id, data("lain@contoh.id")); assert.equal((await getUser())!.profile!.email, mail("a"), "email terverifikasi tidak bisa diganti");
  await assert.rejects(changePassword("apa saja", "baru-12345"), /salah/); await assert.rejects(login(mail("a"), "google"), /salah/);
  jar.clear(); assert.equal(await google("a"), "/orders"); assert.equal((await getUser())!.id, me.id);
});
test("token atau state yang tidak cocok ditolak", async () => {
  jar.clear();
  await assert.rejects(google("b", "/orders", {}, "palsu"), /Waktu masuk habis/);
  for (const over of [{ nonce: "lain" }, { aud: "lain" }, { iss: "https://jahat.id" }, { exp: 1 }]) await assert.rejects(google("b", "/orders", over), /Waktu masuk habis/);
  for (const over of [{ email_verified: false }, { email: "b@perusahaan.id" }]) await assert.rejects(google("b", "/orders", over), /Gmail/);
  assert.equal(identity({ iss: "accounts.google.com", aud: ID, exp: 9e9, nonce: "n", sub: "1", email: "B@Perusahaan.id", email_verified: true, hd: "perusahaan.id" }, "n").email, "b@perusahaan.id");
  await startGoogle(O, "/orders"); const url = new URLSearchParams({ state: "x", code: "y" }); jar.delete("djw_google"); await assert.rejects(finishGoogle(O, url), /Waktu masuk habis/);
});
test("akun lama: pemilik Gmail mengambil alih, kata sandi dan sesi pendaftar lama mati", async () => {
  jar.clear(); await register(data(mail("c")), "penyerang-1", "v1"); const id = (await getUser())!.id, lama = new Map(jar);
  jar.clear(); assert.equal(await google("c"), "/orders"); assert.equal((await getUser())!.id, id); assert.equal(await sessions(mail("c")), 1);
  jar.clear(); await assert.rejects(login(mail("c"), "penyerang-1"), /salah/); for (const [k, v] of lama) jar.set(k, v); assert.equal(await getUser(), null);
});
test("akun yang sedang masuk ditautkan; Google milik akun lain ditolak", async () => {
  jar.clear(); await register(data(`d${tag}@kantor.id`), "kata-sandi-1", "v1"); const id = (await getUser())!.id;
  await assert.rejects(google("a"), /akun lain/); assert.equal((await getUser())!.verified, false);
  await google("d", "/account"); const me = (await getUser())!; assert.deepEqual([me.id, me.verified, me.has_password, me.profile!.email], [id, true, true, mail("d")]);
  await assert.rejects(google("e"), /akun lain/);
});
test("pendaftaran yang ditinggal bisa dilanjutkan di perangkat lain", async () => {
  jar.clear(); await google("f"); const satu = (await getUser())!.id;
  jar.clear(); assert.match(await google("f"), /signup/); const dua = (await getUser())!; assert.ok(dua.id !== satu && dua.google);
  await register(data(mail("f")), null, "v1"); assert.equal((await getUser())!.verified, true);
});
