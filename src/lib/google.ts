import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { enter, noPassword } from "./account.ts";
import { CALLBACK, TOKEN_URL, cfg } from "./config.ts";
import { query, tx } from "./db.ts";
import { ensureUser, getUser, limit, same } from "./session.ts";

/** Selama aktif, akun baru hanya bisa dibuat lewat Google. */
export const googleOn = () => !!cfg("GOOGLE_CLIENT_ID") && !!cfg("GOOGLE_CLIENT_SECRET");

const FAIL = {
  mati: "Masuk dengan Google sedang tidak aktif.",
  batal: "Masuk dengan Google dibatalkan.",
  sesi: "Waktu masuk habis atau halaman dibuka dari browser lain. Coba lagi.",
  gmail: "Pakai akun Gmail atau Google Workspace yang emailnya sudah terverifikasi.",
  lain: "Akun Google atau email itu sudah dipakai akun lain di sini. Keluar dulu, lalu masuk dengan akun tersebut.",
  gagal: "Google belum bisa dihubungi. Coba lagi sebentar.",
} as const;
type Reason = keyof typeof FAIL;
export class GoogleFail extends Error { constructor(public reason: Reason) { super(FAIL[reason]); } }
export const failText = (v: unknown) => (typeof v === "string" && Object.hasOwn(FAIL, v) ? FAIL[v as Reason] : "");

const FLOW = "djw_google";
type Flow = { state: string; nonce: string; verifier: string; next: string };

/** Alamat halaman pilih akun Google. State, nonce, dan PKCE mengikat jawabannya ke browser ini. */
export async function startGoogle(origin: string, next: string) {
  if (!googleOn()) throw new GoogleFail("mati");
  const [state, nonce, verifier] = [0, 1, 2].map(() => randomBytes(32).toString("base64url")) as [string, string, string];
  (await cookies()).set(FLOW, Buffer.from(JSON.stringify({ state, nonce, verifier, next } satisfies Flow)).toString("base64url"), { httpOnly: true, sameSite: "lax", path: "/api/v1/auth/google", maxAge: 600, secure: origin.startsWith("https:") });
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: cfg("GOOGLE_CLIENT_ID"), redirect_uri: origin + CALLBACK, response_type: "code", scope: "openid email profile", state, nonce,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", prompt: "select_account" })}`;
}

export type Claims = { iss: string; aud: string; exp: number; nonce?: string; sub: string; email?: string; email_verified?: boolean; hd?: string; name?: string };
/** Google hanya menjamin pemilik email untuk Gmail dan domain Workspace; email lain di akun Google bisa sudah berpindah tangan. */
export function identity(c: Claims, nonce: string) {
  const email = (c.email ?? "").toLowerCase();
  if (!/^(https:\/\/)?accounts\.google\.com$/.test(c.iss) || c.aud !== cfg("GOOGLE_CLIENT_ID") || !(c.exp * 1000 > Date.now()) || !same(c.nonce ?? "", nonce) || !c.sub) throw new GoogleFail("sesi");
  if (c.email_verified !== true || !(/@(gmail|googlemail)\.com$/.test(email) || c.hd)) throw new GoogleFail("gmail");
  return { sub: c.sub, email, name: (c.name ?? "").trim().slice(0, 120) };
}

/** Mengembalikan halaman tujuan. */
export async function finishGoogle(origin: string, q: URLSearchParams) {
  const jar = await cookies(), raw = jar.get(FLOW)?.value;
  jar.set(FLOW, "", { path: "/api/v1/auth/google", maxAge: 0 });
  if (!googleOn()) throw new GoogleFail("mati");
  let flow: Flow;
  try { flow = JSON.parse(Buffer.from(raw ?? "", "base64url").toString()); } catch { throw new GoogleFail("sesi"); }
  if (!same(q.get("state") ?? "", flow.state)) throw new GoogleFail("sesi");
  if (!q.get("code")) throw new GoogleFail("batal");
  await limit("google", 30);
  let claims: Claims;
  try {
    const res = await fetch(TOKEN_URL, { method: "POST", cache: "no-store", signal: AbortSignal.timeout(10_000), body: new URLSearchParams({
      grant_type: "authorization_code", code: q.get("code")!, client_id: cfg("GOOGLE_CLIENT_ID"), client_secret: cfg("GOOGLE_CLIENT_SECRET"), redirect_uri: origin + CALLBACK, code_verifier: flow.verifier }) });
    const out = (await res.json()) as { id_token?: string; error?: string };
    if (!out.id_token) throw new Error(`${res.status} ${out.error}`);
    // Token diterima langsung dari Google lewat TLS, jadi tanda tangannya tidak perlu diperiksa ulang (OpenID Connect Core 3.1.3.7).
    claims = JSON.parse(Buffer.from(out.id_token.split(".")[1]!, "base64url").toString());
  } catch (e) { console.error("Masuk Google gagal", (e as Error).message); throw new GoogleFail("gagal"); }
  return (await signIn(identity(claims, flow.nonce))) === "baru" && !flow.next.startsWith("/onboarding?") ? `/signup?next=${encodeURIComponent(flow.next)}` : flow.next;
}

const clash = (e: any): never => { throw e?.code === "23505" ? new GoogleFail("lain") : e; };
export async function signIn({ sub, email, name }: { sub: string; email: string; name: string }): Promise<"masuk" | "baru"> {
  const me = await getUser();
  const [owner] = await query<{ id: string }>("SELECT id FROM users WHERE google_sub=$1 AND password_hash IS NOT NULL", [sub]);
  if (me?.profile) {
    // Sudah masuk dengan kata sandi: Google membuktikan emailnya, dan email akun mengikuti Google.
    if (owner ? owner.id !== me.id : me.verified) throw new GoogleFail("lain");
    if (!owner) await tx(async (t) => {
      await t.query("UPDATE users SET google_sub=NULL WHERE google_sub=$1 AND password_hash IS NULL", [sub]);
      await t.query("UPDATE users SET google_sub=$2, email=$3 WHERE id=$1", [me.id, sub, email]);
    }).catch(clash);
    return "masuk";
  }
  if (owner) { await enter(owner.id); return "masuk"; }
  // Email yang belum pernah dibuktikan bisa didaftarkan siapa saja lebih dulu. Pemilik Gmail mengambil alih: kata sandi dan sesi lama mati.
  const claimed = await tx(async (t) => {
    await t.query("UPDATE users SET google_sub=NULL WHERE google_sub=$1 AND password_hash IS NULL", [sub]);
    const [u] = await t.query<{ id: string }>("UPDATE users SET google_sub=$2, password_hash=$3 WHERE email=$1 AND password_hash IS NOT NULL AND google_sub IS NULL RETURNING id", [email, sub, noPassword()]);
    if (u) await t.query("DELETE FROM sessions WHERE user_id=$1", [u.id]);
    return u;
  }).catch(clash);
  if (claimed) { await enter(claimed.id); return "masuk"; }
  // Akun baru: identitasnya menempel di tamu ini sampai nomor WhatsApp dan persetujuan diisi.
  const guest = await ensureUser();
  await query("UPDATE users SET google_sub=$2, email=$3, name=$4 WHERE id=$1 AND password_hash IS NULL", [guest.id, sub, email, name]).catch(clash);
  return "baru";
}
