import "server-only";
import { createHmac, randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import { query, tx } from "./db.ts";
import { HttpError, isUuid } from "./http.ts";
import { adminSecret, attempt, limit, ensureUser, getUser, requireUser, same, startSession } from "./session.ts";
import type { Profile } from "./types.ts";

const derive = promisify(scrypt) as (password: string, salt: string, length: number) => Promise<Buffer>;
export const hash = async (password: string, salt = randomBytes(16).toString("hex")) => `${salt}:${(await derive(password, salt, 32)).toString("hex")}`;
export const matches = async (password: string, stored: string) => same(await hash(password, stored.split(":")[0]), stored);
/** Penanda akun tanpa kata sandi: tidak ada kata sandi yang hash-nya bisa sama dengan ini. */
export const noPassword = () => `google:${randomBytes(32).toString("base64url")}`;
export const DUMMY = `${"0".repeat(32)}:${"0".repeat(64)}`;

const taken = (e: any): never => { throw e?.code === "23505" ? new HttpError(409, "Email ini sudah terdaftar. Masuk dengan akun itu, atau pakai email lain.") : e; };

/** Tamu yang mengisi data diri menjadi akun; pesanan dan brand kit-nya ikut karena barisnya sama. */
export async function register(p: Profile, password: string | null, version: string) {
  await limit("daftar", 30); // akun baru membawa kredit AI gratis
  const hashed = password === null ? noPassword() : await hash(password);
  const user = await ensureUser();
  const rows = await query("UPDATE users SET name=$2,phone=$3,email=$4,company=$5,address=$6,password_hash=$7,terms_version=$8,consent_at=NOW() WHERE id=$1 AND password_hash IS NULL RETURNING id",
    [user.id, p.name, p.phone, p.email, p.company, p.address, hashed, version]).catch(taken);
  if (!rows.length) throw new HttpError(409, "Akun sudah dibuat. Muat ulang halaman.");
  await startSession(user.id);
}
export const updateProfile = (id: string, p: Profile) =>
  // Email yang sudah dibuktikan lewat Google tidak bisa diganti dari formulir.
  query("UPDATE users SET name=$2,phone=$3,email=CASE WHEN google_sub IS NULL THEN $4 ELSE email END,company=$5,address=$6 WHERE id=$1", [id, p.name, p.phone, p.email, p.company, p.address]).catch(taken);

export async function login(email: string, password: string) {
  const passed = await limit(`login:${email}`, 10);
  const [u] = await query<{ id: string; password_hash: string }>("SELECT id, password_hash FROM users WHERE email=$1 AND password_hash IS NOT NULL", [email]);
  // Email yang tidak ada tetap dihitung hash-nya, supaya lama respons tidak membocorkan siapa yang terdaftar.
  if (!(await matches(password, u?.password_hash ?? DUMMY)) || !u) throw new HttpError(401, "Email atau kata sandi salah.");
  passed();
  await enter(u.id);
}
/** Masuk ke akun yang sudah terbukti; pesanan dan brand kit tamu di browser ini ikut pindah. */
export async function enter(id: string) {
  const guest = await getUser();
  if (guest && !guest.profile) await tx(async (t) => {
    await t.query("UPDATE orders SET user_id=$2 WHERE user_id=$1", [guest.id, id]);
    await t.query("UPDATE brand_kits SET user_id=$2 WHERE user_id=$1", [guest.id, id]);
  });
  await startSession(id);
}

/** Mengganti kata sandi hanya jika hash lama masih sama, lalu mengeluarkan semua perangkat lain. */
async function replace(id: string, old: string, password: string) {
  const next = await hash(password);
  await tx(async (t) => {
    if (!(await t.query("UPDATE users SET password_hash=$3 WHERE id=$1 AND password_hash=$2 RETURNING id", [id, old, next])).length) throw new HttpError(409, "Kata sandi sudah berubah. Coba lagi.");
    await t.query("DELETE FROM sessions WHERE user_id=$1", [id]);
  });
  await startSession(id);
}
const stored = async (id: string) => (await query<{ password_hash: string | null }>("SELECT password_hash FROM users WHERE id=$1", [id]))[0]?.password_hash;

export async function changePassword(current: string, password: string) {
  const { id } = await requireUser();
  const old = await stored(id);
  const passed = attempt(`password:${id}`, 10);
  if (!old || !(await matches(current, old))) throw new HttpError(400, "Kata sandi sekarang salah.");
  passed();
  await replace(id, old, password);
}

// Tanda tangan memuat hash kata sandi, jadi tautan mati begitu dipakai.
const signReset = (id: string, exp: string, old: string) => createHmac("sha256", adminSecret()).update(`reset:${id}:${exp}:${old}`).digest("hex");
/** Tautan atur ulang 24 jam, dibuat tim ops untuk dikirim ke nomor WhatsApp terdaftar. */
export async function resetToken(id: string) {
  const old = isUuid(id) && (await stored(id));
  if (!old) throw new HttpError(404, "Pelanggan ini belum punya akun.");
  const exp = String(Date.now() + 86400_000);
  return `${id}.${exp}.${signReset(id, exp, old)}`;
}
export async function resetPassword(token: string, password: string) {
  const [id = "", exp = "", sig = ""] = token.split(".");
  const old = adminSecret() && isUuid(id) && Number(exp) > Date.now() && (await stored(id));
  if (!old || !same(sig, signReset(id, exp, old))) throw new HttpError(400, "Tautan sudah dipakai atau kedaluwarsa. Minta tautan baru ke tim kami.");
  await replace(id, old, password);
}
