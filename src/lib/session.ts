import "server-only";
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { query } from "./db.ts";
import { HttpError, isUuid } from "./http.ts";
import { ALL, can, cleanPerms, type Perm, type Staff } from "./roles.ts";
import type { Profile } from "./types.ts";

const USER = "djw_session";
const OPS = "djw_ops";
// Demo di alamat http (tanpa domain) tetap harus bisa masuk; di alamat https cookie selalu Secure.
const secure = () => (process.env.SITE_URL ? process.env.SITE_URL.startsWith("https:") : process.env.NODE_ENV === "production" && !process.env.PAYMENT_SIMULATE);
const cookie = (maxAge: number) => ({ httpOnly: true, sameSite: "lax", path: "/", maxAge, secure: secure() }) as const;

export const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** Cookie berisi token sesi akun, atau UUID tamu selama akun belum dibuat. Satu browser hanya punya satu peran: selama masuk sebagai tim, tidak ada pelanggan. */
export const getUser = cache(async () => {
  if (await getStaff()) return null;
  const value = (await cookies()).get(USER)?.value ?? "";
  const guest = isUuid(value);
  if (!guest && !/^[0-9a-f]{64}$/.test(value)) return null;
  const [u] = await query<{ id: string; credits: number; profile: Profile | null; google: { name: string; email: string } | null; verified: boolean; has_password: boolean }>(
    `SELECT id, credits, CASE WHEN password_hash IS NOT NULL THEN json_build_object('name',name,'phone',phone,'email',email,'company',company,'address',address) END AS profile,
       CASE WHEN password_hash IS NULL AND google_sub IS NOT NULL THEN json_build_object('name',name,'email',email) END AS google,
       password_hash IS NOT NULL AND google_sub IS NOT NULL AS verified, COALESCE(password_hash NOT LIKE 'google:%', FALSE) AS has_password
     FROM users WHERE ${guest ? "id=$1 AND password_hash IS NULL" : "id=(SELECT user_id FROM sessions WHERE token_hash=$1 AND expires_at>NOW())"}`, [guest ? value : sha(value)]);
  return u ?? null;
});
/** Halaman pribadi: tanpa sesi, pelanggan diarahkan masuk lalu kembali ke sini. */
export async function userPage(path: string) {
  return (await getUser()) ?? redirect(`/login?next=${encodeURIComponent(path)}`);
}
export async function startSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  await query("DELETE FROM sessions WHERE expires_at<NOW()");
  await query("INSERT INTO sessions VALUES ($1,$2,NOW() + INTERVAL '30 days')", [sha(token), userId]);
  const jar = await cookies();
  jar.set(USER, token, cookie(30 * 86400));
  await opsLogout();
}
export async function endSession() {
  const jar = await cookies();
  await query("DELETE FROM sessions WHERE token_hash=$1", [sha(jar.get(USER)?.value ?? "")]);
  jar.delete(USER);
}
export async function requireUser() {
  return (await getUser()) ?? (() => { throw new HttpError(401, "Sesi berakhir. Masuk lagi untuk melanjutkan."); })();
}
export async function ensureUser() {
  const user = await getUser();
  if (user) return user;
  const id = randomUUID();
  await query("INSERT INTO users (id) VALUES ($1)", [id]);
  (await cookies()).set(USER, id, cookie(365 * 86400));
  return { id, credits: 5, profile: null, google: null, verified: false, has_password: false };
}

export const same = (a: string, b: string) => {
  const h = (s: string) => createHmac("sha256", "cmp").update(s).digest();
  return timingSafeEqual(h(a), h(b));
};
/** Kata sandi dari .env. Tanpa ADMIN_PASSWORD, kata sandi ops memegang semua akses. Tiap jenis ditandatangani dengan kata sandinya sendiri, jadi tim ops tidak bisa membuat cookie admin. */
type Shared = "admin" | "ops";
export const adminSecret = () => process.env.ADMIN_PASSWORD || process.env.OPS_PASSWORD || "";
const secret = (role: Shared) => (role === "admin" ? adminSecret() : process.env.OPS_PASSWORD || "");
const sign = (role: Shared, exp: string) => createHmac("sha256", secret(role)).update(`${role}:${exp}`).digest("hex");
/** Pemilik server selalu bisa masuk, jadi salah mengatur peran tidak pernah mengunci semua orang di luar. */
const OWNER: Staff = { id: null, name: "Pemilik", role: "CEO", perms: ALL };
const sharedTeam = async (): Promise<Staff | null> => {
  const [r] = await query<{ name: string; permissions: Perm[] }>("SELECT name, permissions FROM staff_roles WHERE shared LIMIT 1");
  return r ? { id: null, name: "Tim (kata sandi bersama)", role: r.name, perms: cleanPerms(r.permissions) } : null;
};

/** Anggota tim yang sedang masuk. Hak akses dibaca dari database tiap permintaan, jadi perubahan peran langsung berlaku. */
export const getStaff = cache(async (): Promise<Staff | null> => {
  const value = (await cookies()).get(OPS)?.value ?? "";
  if (/^[0-9a-f]{64}$/.test(value)) {
    const [s] = await query<{ id: string; name: string; role: string; code: string | null; permissions: Perm[] }>(
      "SELECT s.id, s.name, r.name AS role, r.code, r.permissions FROM staff_sessions t JOIN staff s ON s.id=t.staff_id JOIN staff_roles r ON r.id=s.role_id WHERE t.token_hash=$1 AND t.expires_at>NOW() AND s.active", [sha(value)]);
    return s ? { id: s.id, name: s.name, role: s.role, perms: s.code === "CEO" ? ALL : cleanPerms(s.permissions) } : null;
  }
  const [role = "", exp = "", sig = ""] = value.split(".");
  if ((role !== "admin" && role !== "ops") || !secret(role) || !(Number(exp) > Date.now()) || !same(sig, sign(role, exp))) return null;
  return role === "admin" ? OWNER : sharedTeam();
});
/** Untuk API: cukup salah satu hak yang disebut. */
export async function requirePerm(...any: Perm[]) {
  const me = await getStaff();
  if (!me) throw new HttpError(401, "Sesi tim berakhir. Masuk lagi.");
  if (!can(me, ...any)) throw new HttpError(403, "Peran Anda tidak punya akses untuk tindakan ini.");
  return me;
}
/** Untuk halaman /ops. Tanpa hak apa pun yang disebut berarti cukup masuk sebagai tim. */
export async function staffPage(...any: Perm[]) {
  const me = (await getStaff()) ?? redirect("/ops/login");
  if (any.length && !can(me, ...any)) redirect("/ops/account?denied=1");
  return me;
}
/** Halaman masuk, daftar, dan pesan milik pelanggan; tim yang sedang masuk dikembalikan ke dashboard. */
export async function customerOnly() {
  if (await getStaff()) redirect("/ops");
}

const tries = new Map<string, number[]>();
/** Mencatat percobaan sebelum kata sandi diperiksa, supaya tebakan paralel ikut terhitung. */
export function attempt(key: string, max: number) {
  const since = Date.now() - 15 * 60_000;
  if (tries.size > 1000) for (const [k, v] of tries) if (v.at(-1)! < since) tries.delete(k);
  const recent = (tries.get(key) ?? []).filter((t) => t > since);
  // shortcut: hitungan di memori satu proses, pindahkan ke Redis saat server lebih dari satu.
  if (recent.length >= max) throw new HttpError(429, "Terlalu banyak percobaan. Coba lagi 15 menit lagi.");
  tries.set(key, [...recent, Date.now()]);
  return () => { tries.delete(key); };
}
/** Batas per alamat IP. `total` membatasi semua orang sekaligus, jadi hanya untuk layanan berbiaya: pada login atau unggahan, orang lain bisa menghabiskannya dan mengunci semua orang. Caddy mengisi alamat asli di urutan terakhir. */
export async function limit(key: string, max: number, total = Infinity) {
  const from = (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";
  const passed = attempt(`${key}|${from}`, max);
  if (total < Infinity) attempt(key, total);
  return passed;
}

/** Masuk dengan kata sandi dari .env: pemilik, atau tim bersama selama belum dimatikan CEO. */
export async function opsLogin(password: string) {
  if (!adminSecret()) throw new HttpError(503, "OPS_PASSWORD belum diatur di server.");
  const passed = await limit("ops", 20);
  const role = (["admin", "ops"] as const).find((r) => secret(r) && same(password, secret(r)));
  if (!role) throw new HttpError(401, "Kata sandi salah.");
  passed();
  if (role === "ops" && !(await sharedTeam())) throw new HttpError(403, "Kata sandi bersama sudah dimatikan. Masuk dengan email Anda.");
  await endSession();
  await opsLogout();
  const exp = String(Date.now() + 12 * 3600_000);
  (await cookies()).set(OPS, `${role}.${exp}.${sign(role, exp)}`, cookie(12 * 3600));
}
export async function startStaffSession(id: string) {
  await endSession();
  await opsLogout();
  const token = randomBytes(32).toString("hex");
  await query("DELETE FROM staff_sessions WHERE expires_at<NOW()");
  await query("INSERT INTO staff_sessions VALUES ($1,$2,NOW() + INTERVAL '12 hours')", [sha(token), id]);
  await query("UPDATE staff SET last_login=NOW() WHERE id=$1", [id]);
  (await cookies()).set(OPS, token, cookie(12 * 3600));
}
export async function opsLogout() {
  const jar = await cookies(), value = jar.get(OPS)?.value ?? "";
  if (value) await query("DELETE FROM staff_sessions WHERE token_hash=$1", [sha(value)]);
  jar.delete(OPS);
}

/** Halaman publik dengan ?preview=1 menampilkan draf, hanya untuk pengelola konten. */
export const wantsDraft = async (q: Promise<{ preview?: string }>) => !!(await q).preview && can(await getStaff(), "content");
