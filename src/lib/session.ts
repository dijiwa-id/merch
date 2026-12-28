import "server-only";
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { query } from "./db.ts";
import { HttpError, isUuid } from "./http.ts";
import type { Profile } from "./types.ts";

const USER = "djw_session";
const OPS = "djw_ops";
const cookie = (maxAge: number) => ({ httpOnly: true, sameSite: "lax", path: "/", maxAge, secure: process.env.NODE_ENV === "production" && !process.env.PAYMENT_SIMULATE }) as const;

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** Cookie berisi token sesi akun, atau UUID tamu selama akun belum dibuat. */
export async function getUser() {
  const value = (await cookies()).get(USER)?.value ?? "";
  const guest = isUuid(value);
  if (!guest && !/^[0-9a-f]{64}$/.test(value)) return null;
  const [u] = await query<{ id: string; credits: number; profile: Profile | null }>(
    `SELECT id, credits, CASE WHEN password_hash IS NOT NULL THEN json_build_object('name',name,'phone',phone,'email',email,'company',company,'address',address) END AS profile
     FROM users WHERE ${guest ? "id=$1 AND password_hash IS NULL" : "id=(SELECT user_id FROM sessions WHERE token_hash=$1 AND expires_at>NOW())"}`, [guest ? value : sha(value)]);
  return u ?? null;
}
/** Halaman pribadi: tanpa sesi, pelanggan diarahkan masuk lalu kembali ke sini. */
export async function userPage(path: string) {
  return (await getUser()) ?? redirect(`/login?next=${encodeURIComponent(path)}`);
}
export async function startSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  await query("DELETE FROM sessions WHERE user_id=$1 AND expires_at<NOW()", [userId]);
  await query("INSERT INTO sessions VALUES ($1,$2,NOW() + INTERVAL '30 days')", [sha(token), userId]);
  (await cookies()).set(USER, token, cookie(30 * 86400));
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
  return { id, credits: 5, profile: null };
}

export const same = (a: string, b: string) => {
  const h = (s: string) => createHmac("sha256", "cmp").update(s).digest();
  return timingSafeEqual(h(a), h(b));
};
export type Role = "admin" | "ops";
/** Tanpa ADMIN_PASSWORD, kata sandi ops memegang semua akses. Tiap peran ditandatangani dengan kata sandinya sendiri, jadi tim ops tidak bisa membuat cookie admin. */
export const adminSecret = () => process.env.ADMIN_PASSWORD || process.env.OPS_PASSWORD || "";
const secret = (role: Role) => (role === "admin" ? adminSecret() : process.env.OPS_PASSWORD || "");
const sign = (role: Role, exp: string) => createHmac("sha256", secret(role)).update(`${role}:${exp}`).digest("hex");

async function opsRole(): Promise<Role | null> {
  const [role = "", exp = "", sig = ""] = ((await cookies()).get(OPS)?.value ?? "").split(".");
  if ((role !== "admin" && role !== "ops") || !secret(role)) return null;
  return Number(exp) > Date.now() && same(sig, sign(role, exp)) ? role : null;
}
export async function requireOps() {
  if (!(await opsRole())) throw new HttpError(401, "Sesi ops berakhir. Masuk lagi.");
}
export async function requireAdmin() {
  await requireOps();
  if ((await opsRole()) !== "admin") throw new HttpError(403, "Hanya super admin yang bisa melakukan ini.");
}
export async function opsPage() {
  return (await opsRole()) ?? redirect("/ops/login");
}
export async function adminPage() {
  if ((await opsPage()) !== "admin") redirect("/ops/queue");
}

const tries = new Map<string, number[]>();
/** Mencatat percobaan sebelum kata sandi diperiksa, supaya tebakan paralel ikut terhitung. */
export function attempt(key: string, max: number) {
  const since = Date.now() - 15 * 60_000;
  if (tries.size > 1000) for (const [k, v] of tries) if (v.at(-1)! < since) tries.delete(k);
  const recent = (tries.get(key) ?? []).filter((t) => t > since);
  // shortcut: hitungan di memori satu proses tanpa batas per-IP, pindahkan ke Redis atau Nginx saat server lebih dari satu.
  if (recent.length >= max) throw new HttpError(429, "Terlalu banyak percobaan. Coba lagi 15 menit lagi.");
  tries.set(key, [...recent, Date.now()]);
  return () => { tries.delete(key); };
}

export async function opsLogin(password: string) {
  if (!adminSecret()) throw new HttpError(503, "OPS_PASSWORD belum diatur di server.");
  const passed = attempt("ops", 20);
  const role = (["admin", "ops"] as const).find((r) => secret(r) && same(password, secret(r)));
  if (!role) throw new HttpError(401, "Kata sandi salah.");
  passed();
  const exp = String(Date.now() + 12 * 3600_000);
  (await cookies()).set(OPS, `${role}.${exp}.${sign(role, exp)}`, cookie(12 * 3600));
}
export const opsLogout = async () => { (await cookies()).delete(OPS); };
