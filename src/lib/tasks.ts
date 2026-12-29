import "server-only";
import { COLUMNS, KINDS, PLAN, PRIORITIES, type Column, type Kind, type Priority, type Task } from "./board.ts";
import { query, tx, type Tx } from "./db.ts";
import { HttpError, date, isUuid, oneOf, text, uuid } from "./http.ts";
import { addDays, today } from "./pricing.ts";
import type { Staff } from "./roles.ts";
import { STATUSES, type Status } from "./types.ts";

const DAY = 86400_000, keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as T[];

/** Membuat tugas standar pesanan sekali saja, lalu menyamakannya dengan status pesanan. Aman dipanggil berulang. */
export async function planOrder(t: Tx, orderId: string) {
  const [o] = await t.query<{ status: Status; target_date: string }>("SELECT status, target_date FROM orders WHERE id=$1", [orderId]);
  if (!o || STATUSES.indexOf(o.status) < STATUSES.indexOf("DP_PAID")) throw new HttpError(409, "Tugas dibuat setelah DP masuk.");
  const now = today(), days = Math.max(0, Math.round((Date.parse(o.target_date) - Date.parse(now)) / DAY) - 2); // 2 hari untuk pengiriman
  for (const [n, p] of PLAN.entries())
    await t.query("INSERT INTO tasks (title,kind,status,due_date,order_id,auto_key,checklist,position,created_by) VALUES ($1,$2,'TODO',$3,$4,$5,$6,$7,'Otomatis') ON CONFLICT DO NOTHING",
      [p.title, p.kind, p.at === null ? o.target_date : addDays(now, Math.round(days * p.at)), orderId, p.key, JSON.stringify(p.checklist.map((text) => ({ text, done: false }))), 1_000_000 + n]);
  await followOrder(t, orderId, o.status);
}
/** Semua yang mengubah lebih dari satu kartu bergiliran di sini, supaya tidak saling mengunci dengan pembayaran. */
const queue = (t: Tx) => t.query("SELECT pg_advisory_xact_lock(7302)");
/** Hanya maju: kartu yang sudah dipindah tim lebih jauh tidak ditarik mundur. */
export async function followOrder(t: Tx, orderId: string, status: Status) {
  await queue(t);
  if (status === "CANCELLED") return void (await t.query("UPDATE tasks SET archived=TRUE, rev=rev+1 WHERE order_id=$1 AND auto_key IS NOT NULL AND status<>'DONE' AND NOT archived", [orderId]));
  const at = STATUSES.indexOf(status), reached = (k: "start" | "end") => PLAN.filter((p) => STATUSES.indexOf(p[k]) <= at).map((p) => p.key);
  await t.query("UPDATE tasks SET status='DONE', done_at=NOW(), rev=rev+1 WHERE order_id=$1 AND auto_key = ANY($2) AND status<>'DONE'", [orderId, reached("end")]);
  await t.query("UPDATE tasks SET status='DOING', rev=rev+1 WHERE order_id=$1 AND auto_key = ANY($2) AND status='TODO'", [orderId, reached("start")]);
}

const SELECT = `SELECT t.id, t.title, t.note, t.kind, t.status, t.priority, t.due_date, t.order_id, o.order_number, t.assignee_id, s.name AS assignee, t.auto_key, t.checklist, t.rev, (SELECT COUNT(*)::int FROM task_comments c WHERE c.task_id=t.id) AS comments
  FROM tasks t LEFT JOIN orders o ON o.id=t.order_id LEFT JOIN staff s ON s.id=t.assignee_id WHERE NOT t.archived`;
export type Filter = { who?: string | null; kind?: string | null; order?: string | null; q?: string; late?: boolean };
export const listTasks = (f: Filter = {}) => query<Task>(
  `${SELECT} AND (t.status<>'DONE' OR t.done_at > NOW() - INTERVAL '14 days' OR t.order_id=$3::uuid) AND ($1::uuid IS NULL OR t.assignee_id=$1) AND ($2::text IS NULL OR t.kind=$2) AND ($3::uuid IS NULL OR t.order_id=$3)
   AND ($4='' OR POSITION(LOWER($4) IN LOWER(t.title || ' ' || COALESCE(o.order_number,'') || ' ' || COALESCE(s.name,'')))>0) AND ($5::date IS NULL OR (t.status<>'DONE' AND t.due_date<$5)) ORDER BY t.position, t.created_at LIMIT 1000`,
  [isUuid(f.who) ? f.who : null, f.kind && f.kind in KINDS ? f.kind : null, isUuid(f.order) ? f.order : null, f.q ?? "", f.late ? today() : null]);
export const getTask = async (id: string) => (isUuid(id) ? (await query<Task & { created_by: string; created_at: Date }>(`${SELECT.replace("t.rev,", "t.rev, t.created_by, t.created_at,")} AND t.id=$1`, [id]))[0] : undefined);
export const commentsOf = (id: string) => query<{ id: number; actor: string; body: string; created_at: Date }>("SELECT id, actor, body, created_at FROM task_comments WHERE task_id=$1 ORDER BY id", [id]);

async function values(b: Record<string, unknown>) {
  const raw = Array.isArray(b.checklist) ? b.checklist : [];
  if (raw.length > 30) throw new HttpError(400, "Daftar periksa maksimal 30 butir.");
  const checklist = raw.map((c) => ({ text: text(c?.text, 160, "Butir daftar periksa", 1), done: c?.done === true }));
  const order = b.order_id ? uuid(b.order_id) : null, who = b.assignee_id ? uuid(b.assignee_id) : null;
  if (order && !(await query("SELECT 1 FROM orders WHERE id=$1", [order])).length) throw new HttpError(404, "Pesanan tidak ditemukan.");
  if (who && !(await query("SELECT 1 FROM staff WHERE id=$1", [who])).length) throw new HttpError(404, "Penanggung jawab tidak ditemukan.");
  return [text(b.title, 160, "Judul", 3), text(b.note ?? "", 2000, "Keterangan"), oneOf(b.kind, keys<Kind>(KINDS), "Jenis"), oneOf(b.priority, keys<Priority>(PRIORITIES), "Prioritas"), b.due_date ? date(b.due_date) : null, order, who, JSON.stringify(checklist)] as const;
}
/** Menaruh kartu sebelum kartu `before` (atau paling bawah) dan menomori ulang kolomnya. */
async function place(t: Tx, id: string, status: Column, before: string | null) {
  await queue(t);
  const ids = (await t.query<{ id: string }>("SELECT id FROM tasks WHERE status=$1 AND id<>$2 AND NOT archived ORDER BY position, created_at", [status, id])).map((r) => r.id), at = before ? ids.indexOf(before) : -1;
  ids.splice(at < 0 ? ids.length : at, 0, id);
  const [row] = await t.query<{ title: string }>("UPDATE tasks SET done_at=CASE WHEN $2<>'DONE' THEN NULL WHEN status='DONE' THEN done_at ELSE NOW() END, status=$2, rev=rev+1 WHERE id=$1 AND NOT archived RETURNING title", [id, status]);
  if (!row) throw new HttpError(404, "Tugas tidak ditemukan.");
  await t.query("UPDATE tasks SET position=x.n FROM UNNEST($1::uuid[]) WITH ORDINALITY AS x(id, n) WHERE tasks.id=x.id", [ids]);
  return row.title;
}
export async function addTask(me: Staff, b: Record<string, unknown>) {
  const v = await values(b), status = oneOf(b.status ?? "TODO", keys<Column>(COLUMNS), "Kolom");
  return tx(async (t) => {
    const [r] = await t.query<{ id: string }>("INSERT INTO tasks (title,note,kind,priority,due_date,order_id,assignee_id,checklist,created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id", [...v, `${me.name}, ${me.role}`]);
    return { id: r!.id, title: await place(t, r!.id, status, null) };
  });
}
/** `rev` = versi yang dilihat penyunting, supaya dua orang tidak saling menimpa diam-diam. */
export async function editTask(id: string, b: Record<string, unknown>) {
  const v = await values(b), status = oneOf(b.status, keys<Column>(COLUMNS), "Kolom");
  return tx(async (t) => {
    // Pesanan dikunci sebelum antrean, urutan yang sama dengan pembayaran.
    if (v[5]) await t.query("SELECT 1 FROM orders WHERE id=$1 FOR KEY SHARE", [v[5]]);
    await queue(t);
    const [old] = await t.query<{ status: Column }>("SELECT status FROM tasks WHERE id=$1 AND rev=$2 AND NOT archived FOR UPDATE", [uuid(id), Number.isInteger(b.rev) ? b.rev : -1]);
    if (!old) throw new HttpError(409, "Kartu ini baru saja diubah orang lain. Tutup lalu buka lagi untuk melihat isi terbarunya.");
    const [r] = await t.query<{ title: string }>("UPDATE tasks SET title=$2,note=$3,kind=$4,priority=$5,due_date=$6,order_id=CASE WHEN auto_key IS NULL THEN $7::uuid ELSE order_id END,assignee_id=$8,checklist=$9,rev=rev+1 WHERE id=$1 RETURNING title", [id, ...v]);
    if (old.status !== status) await place(t, id, status, null);
    return r!.title;
  });
}
export const moveTask = (id: string, b: Record<string, unknown>) => {
  const status = oneOf(b.status, keys<Column>(COLUMNS), "Kolom");
  return tx((t) => place(t, uuid(id), status, isUuid(b.before) ? b.before : null));
};
export async function archiveTask(id: string) {
  const [r] = await query<{ title: string }>("UPDATE tasks SET archived=TRUE WHERE id=$1 AND NOT archived RETURNING title", [uuid(id)]);
  if (!r) throw new HttpError(404, "Tugas tidak ditemukan.");
  return r.title;
}
export async function comment(me: Staff, id: string, body: unknown) {
  if (!(await getTask(id))) throw new HttpError(404, "Tugas tidak ditemukan.");
  await query("INSERT INTO task_comments (task_id,staff_id,actor,body) VALUES ($1,$2,$3,$4)", [id, me.id, `${me.name}, ${me.role}`, text(body, 1000, "Komentar", 1)]);
}

export type FlowCard = { id: string; order_number: string; status: Status; qty: number; target_date: string; customer: string; items: string; tasks: number; done: number; people: string | null };
/** Alur pesanan dari desain sampai selesai; yang selesai hanya 14 hari terakhir. */
export const orderFlow = () => query<FlowCard>(
  `SELECT o.id, o.order_number, o.status, o.qty, o.target_date, COALESCE(o.contact_company, o.contact_name, u.company, u.name, 'Tamu') AS customer,
    (SELECT STRING_AGG(k.name, ', ') FROM order_items i JOIN skus k ON k.id=i.sku_id WHERE i.order_id=o.id) AS items,
    (SELECT COUNT(*)::int FROM tasks t WHERE t.order_id=o.id AND NOT t.archived) AS tasks, (SELECT COUNT(*)::int FROM tasks t WHERE t.order_id=o.id AND NOT t.archived AND t.status='DONE') AS done,
    (SELECT STRING_AGG(DISTINCT s.name, ', ') FROM tasks t JOIN staff s ON s.id=t.assignee_id WHERE t.order_id=o.id AND NOT t.archived AND t.status<>'DONE') AS people
   FROM orders o JOIN users u ON u.id=o.user_id WHERE (o.status NOT IN ('DRAFT','DESIGNING','CANCELLED') OR (o.status='DESIGNING' AND u.name IS NOT NULL))
    AND (o.status<>'DONE' OR EXISTS (SELECT 1 FROM order_events e WHERE e.order_id=o.id AND e.status='DONE' AND e.created_at > NOW() - INTERVAL '14 days')) ORDER BY o.target_date LIMIT 500`);
