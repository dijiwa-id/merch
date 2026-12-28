import "server-only";
import { randomBytes } from "node:crypto";
import { DUMMY, hash, matches } from "./account.ts";
import { query, tx } from "./db.ts";
import { HttpError, email, password as strong, text, uuid } from "./http.ts";
import { cleanPerms, type Perm, type Staff } from "./roles.ts";
import { adminSecret, attempt, limit, requirePerm, same, sha, startStaffSession } from "./session.ts";

/** Dicatat setelah tindakannya berhasil. Gagal mencatat tidak boleh membuat tindakan yang sudah tersimpan terlihat gagal lalu diulang. */
export const record = (me: Staff, action: string, target: unknown = "") =>
  query("INSERT INTO staff_log (staff_id,actor,action,target) VALUES ($1,$2,$3,$4)", [me.id, `${me.name}, ${me.role}`, action, String(target ?? "").slice(0, 200)]).then(() => {}, (e) => console.error("Catatan aktivitas gagal disimpan", action, e));

export type RoleRow = { id: string; code: string | null; name: string; permissions: Perm[]; shared: boolean; members: number };
export type Member = { id: string; name: string; email: string; role_id: string; role: string; active: boolean; ready: boolean; last_login: Date | null };
export type LogRow = { id: number; actor: string; action: string; target: string; created_at: Date };
export const listRoles = () => query<RoleRow>("SELECT r.*, (SELECT COUNT(*)::int FROM staff s WHERE s.role_id=r.id) AS members FROM staff_roles r ORDER BY r.created_at");
export const listStaff = () => query<Member>("SELECT s.id, s.name, s.email, s.role_id, r.name AS role, s.active, s.password_hash IS NOT NULL AS ready, s.last_login FROM staff s JOIN staff_roles r ON r.id=s.role_id ORDER BY s.active DESC, s.name");
// shortcut: 200 catatan terbaru per saringan, tambahkan halaman saat CEO perlu melihat lebih jauh.
export const listLog = (staffId: string | null) => query<LogRow>("SELECT id, actor, action, target, created_at FROM staff_log WHERE $1::uuid IS NULL OR staff_id=$1 ORDER BY id DESC LIMIT 200", [staffId]);

const unique = (message: string) => (e: any): never => { throw e?.code === "23505" ? new HttpError(409, message) : e; };
const roleExists = async (id: unknown) => {
  const [r] = await query<{ id: string; name: string }>("SELECT id, name FROM staff_roles WHERE id=$1", [uuid(id)]);
  return r ?? (() => { throw new HttpError(404, "Peran tidak ditemukan."); })();
};

/** Tautan sekali pakai 24 jam; kata sandi dibuat anggota sendiri, jadi CEO tidak pernah mengetahuinya. */
export async function invite(id: unknown) {
  const token = randomBytes(32).toString("hex");
  const [s] = await query<{ name: string }>("UPDATE staff SET invite_hash=$2, invite_until=NOW() + INTERVAL '24 hours' WHERE id=$1 AND active RETURNING name", [uuid(id), sha(token)]);
  if (!s) throw new HttpError(404, "Anggota aktif tidak ditemukan.");
  return { token, name: s.name };
}
export async function addStaff(b: Record<string, unknown>) {
  const name = text(b.name, 120, "Nama", 2), mail = email(b.email), role = await roleExists(b.role_id);
  const [s] = await query<{ id: string }>("INSERT INTO staff (name,email,role_id) VALUES ($1,$2,$3) RETURNING id", [name, mail, role.id]).catch(unique("Email ini sudah dipakai anggota lain."));
  return { id: s!.id, ...(await invite(s!.id)), role: role.name };
}
/** Mengganti peran atau menonaktifkan. Anggota yang dinonaktifkan langsung keluar dari semua perangkat dan tautannya mati. */
export async function updateStaff(me: Staff, id: string, b: Record<string, unknown>) {
  if (uuid(id) === me.id) throw new HttpError(409, "Anda tidak bisa mengubah peran atau menonaktifkan akun sendiri.");
  const role = b.role_id === undefined ? null : await roleExists(b.role_id), active = typeof b.active === "boolean" ? b.active : null;
  return tx(async (t) => {
    const [s] = await t.query<{ name: string }>("UPDATE staff SET role_id=COALESCE($2,role_id), active=COALESCE($3,active), invite_hash=CASE WHEN $3=FALSE THEN NULL ELSE invite_hash END WHERE id=$1 RETURNING name", [id, role?.id ?? null, active]);
    if (!s) throw new HttpError(404, "Anggota tidak ditemukan.");
    if (active === false) await t.query("DELETE FROM staff_sessions WHERE staff_id=$1", [id]);
    return { name: s.name, role: role?.name ?? null };
  });
}

export async function saveRole(id: string | null, b: Record<string, unknown>) {
  const name = text(b.name, 60, "Nama peran", 2), perms = cleanPerms(b.permissions);
  if (!perms.length) throw new HttpError(400, "Pilih minimal satu hak akses.");
  const rows = await (id
    ? query<{ id: string }>("UPDATE staff_roles SET name=$2, permissions=$3 WHERE id=$1 AND code IS DISTINCT FROM 'CEO' RETURNING id", [uuid(id), name, JSON.stringify(perms)])
    : query<{ id: string }>("INSERT INTO staff_roles (name,permissions) VALUES ($1,$2) RETURNING id", [name, JSON.stringify(perms)])).catch(unique("Nama peran ini sudah dipakai."));
  if (!rows.length) throw new HttpError(404, "Peran tidak ditemukan atau tidak bisa diubah.");
  return { id: rows[0]!.id, name };
}
export async function deleteRole(id: string) {
  const [r] = await query<{ name: string }>("DELETE FROM staff_roles WHERE id=$1 AND code IS NULL RETURNING name", [uuid(id)])
    .catch((e) => { throw e?.code === "23503" ? new HttpError(409, "Peran ini masih dipakai anggota. Pindahkan mereka dulu.") : e; });
  if (!r) throw new HttpError(409, "Peran bawaan tidak bisa dihapus.");
  return r.name;
}
/** Menyalakan atau mematikan OPS_PASSWORD; sesi bersama yang masih terbuka ikut mati. */
export const setShared = (on: boolean) => query("UPDATE staff_roles SET shared=$1 WHERE code='TEAM'", [on]);

type Login = { id: string; password_hash: string | null };
export async function staffLogin(mail: string, password: string) {
  const passed = await limit(`staff:${mail}`, 10);
  const [s] = await query<Login>("SELECT id, password_hash FROM staff WHERE email=$1 AND active", [mail]);
  // Email yang tidak ada tetap dihitung hash-nya, supaya lama respons tidak membocorkan siapa anggota tim.
  if (!(await matches(password, s?.password_hash ?? DUMMY)) || !s) throw new HttpError(401, "Email atau kata sandi salah.");
  passed();
  await startStaffSession(s.id);
}
/** Menyimpan kata sandi baru lalu mengeluarkan semua perangkat lain. `where` memastikan tautan atau kata sandi lama masih berlaku saat disimpan. */
async function setPassword(where: string, key: string, password: string, message: string, id: string | null = null) {
  const next = await hash(strong(password));
  const s = await tx(async (t) => {
    const [row] = await t.query<{ id: string }>(`UPDATE staff SET password_hash=$1, invite_hash=NULL, invite_until=NULL WHERE active AND ($3::uuid IS NULL OR id=$3) AND ${where} RETURNING id`, [next, key, id]);
    if (!row) throw new HttpError(400, message);
    await t.query("DELETE FROM staff_sessions WHERE staff_id=$1", [row.id]);
    return row;
  });
  await startStaffSession(s.id);
}
export const activate = (token: string, password: string) => setPassword("invite_hash=$2 AND invite_until>NOW()", sha(token), password, "Tautan sudah dipakai atau kedaluwarsa. Minta tautan baru ke CEO.");
export async function changeStaffPassword(me: Staff, current: string, password: string) {
  if (!me.id) throw new HttpError(409, "Kata sandi ini diatur di berkas .env server.");
  const [s] = await query<Login>("SELECT id, password_hash FROM staff WHERE id=$1", [me.id]);
  const passed = attempt(`staff-password:${me.id}`, 10);
  if (!s?.password_hash || !(await matches(current, s.password_hash))) throw new HttpError(400, "Kata sandi sekarang salah.");
  passed();
  await setPassword("password_hash=$2", s.password_hash, password, "Kata sandi sudah berubah. Coba lagi.", me.id);
}

/** Sesi saja tidak cukup untuk mengganti kunci pembayaran: kata sandi orang itu diminta lagi. */
export async function confirmPassword(password: unknown, ...any: Perm[]) {
  const me = await requirePerm(...any), passed = attempt(`confirm:${me.id ?? "owner"}`, 10), typed = typeof password === "string" ? password : "";
  const [s] = me.id ? await query<Login>("SELECT id, password_hash FROM staff WHERE id=$1", [me.id]) : [];
  if (!(me.id ? await matches(typed, s?.password_hash ?? DUMMY) : same(typed, adminSecret()))) throw new HttpError(403, "Kata sandi Anda salah.");
  passed();
  return me;
}
