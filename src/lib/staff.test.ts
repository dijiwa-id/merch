import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { ALL, cleanPerms, homeOf, menuOf, stepPerm, type Staff } from "./roles.ts";

const FAKE: Record<string, string> = { "server-only": "", "next/headers": "export const cookies = async () => ({ get() {}, set() {}, delete() {} }); export const headers = async () => new Headers({ 'x-forwarded-for': globalThis.__ip ?? '' })", "next/navigation": "export const redirect = () => {}" };
registerHooks({ resolve: (name, context, next) => (name in FAKE ? { url: `data:text/javascript,${encodeURIComponent(FAKE[name]!)}`, shortCircuit: true } : next(name, context)) });
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "djw-"));
process.on("exit", () => rmSync(process.env.DATA_DIR!, { recursive: true, force: true }));
const { query, tx } = await import("./db.ts");
const { activate, addStaff, deleteRole, listRoles, saveRole, staffLogin, updateStaff } = await import("./staff.ts");
const { limit } = await import("./session.ts");
const { addTask, editTask, followOrder, getTask, listTasks, moveTask, planOrder } = Object.assign({}, await import("./tasks.ts"));
const { catalog, createOrder, move } = await import("./orders.ts");
const boss: Staff = { id: null, name: "Uji", role: "CEO", perms: ALL }, tag = randomUUID().slice(0, 8);

test("setiap halaman dan API tim memeriksa hak akses", () => {
  const files = (dir: string, name: string) => (readdirSync(dir, { recursive: true }) as string[]).filter((f) => path.basename(f) === name).map((f) => path.join(dir, f));
  const open = ["ops/login", "ops/logout", "ops/activate"];
  for (const f of files("src/app/api/v1/ops", "route.ts")) {
    if (open.some((o) => f.includes(`${o}/route.ts`))) continue;
    const src = readFileSync(f, "utf8"), handlers = src.match(/export const (GET|POST|PUT|PATCH|DELETE)/g)!.length;
    assert.ok((src.match(/requirePerm\(|confirmPassword\([^\n]*"/g) ?? []).length >= handlers, `${f} tidak memeriksa hak akses`);
  }
  for (const f of files("src/app/ops", "page.tsx")) if (!open.some((o) => f.includes(`${o}/page.tsx`))) assert.match(readFileSync(f, "utf8"), /await staffPage\(/, `${f} terbuka tanpa hak akses`);
});
test("hak akses dibersihkan, dan hak tim tidak bisa dibagikan", () => {
  assert.deepEqual(cleanPerms(["finance:edit", "team", "ngawur", 7]), ["finance", "finance:edit"]);
  assert.deepEqual(cleanPerms("team"), []);
  assert.equal(stepPerm("PRODUCTION"), "production"); assert.equal(stepPerm("DISPATCHED"), "qc"); assert.equal(stepPerm("ngawur"), "qc");
  assert.equal(homeOf({ ...boss, perms: ["content"] }), "/ops/content"); assert.equal(homeOf({ ...boss, perms: [] }), "/ops/account");
  assert.ok(menuOf(boss).some((m) => m.href === "/ops/team") && !menuOf({ ...boss, perms: cleanPerms(ALL) }).some((m) => m.href === "/ops/team"));
  assert.equal(menuOf({ ...boss, perms: ["finance"] })[0]!.href, "/ops/overview/finance");
});
test("tebakan dari banyak alamat tidak mengunci orang lain", async () => {
  const from = (ip: string) => { (globalThis as { __ip?: string }).__ip = ip; };
  for (let i = 0; i < 11; i++) { from(`10.0.0.${i}`); for (let n = 0; n < 20; n++) await limit("uji", 20); await assert.rejects(limit("uji", 20), /Terlalu banyak/); }
  from("10.9.9.9"); await limit("uji", 20);
  await limit("uji-berbiaya", 5, 2); await limit("uji-berbiaya", 5, 2); from("10.9.9.8"); await assert.rejects(limit("uji-berbiaya", 5, 2), /Terlalu banyak/); from("");
});

test("anggota: undangan sekali pakai, nonaktif berarti keluar, peran terpakai tidak bisa dihapus", async () => {
  const role = await saveRole(null, { name: `Uji ${tag}`, permissions: ["content"] }), email = `${tag}@uji.id`;
  await assert.rejects(saveRole(null, { name: `UJI ${tag}`, permissions: ["content"] }), /sudah dipakai/);
  await assert.rejects(saveRole(null, { name: "Kosong", permissions: ["team"] }), /minimal satu/);
  const { token } = await addStaff({ name: "Anggota Uji", email, role_id: role.id });
  await assert.rejects(addStaff({ name: "Kembar", email: email.toUpperCase(), role_id: role.id }), /sudah dipakai/);
  await assert.rejects(staffLogin(email, "rahasia-123"), /salah/); // belum aktivasi
  await activate(token, "rahasia-123"); await assert.rejects(activate(token, "lain-12345"), /sudah dipakai/);
  await staffLogin(email, "rahasia-123");
  const [s] = await query<{ id: string }>("SELECT id FROM staff WHERE email=$1", [email]), sessions = async () => (await query("SELECT 1 FROM staff_sessions WHERE staff_id=$1", [s!.id])).length;
  assert.equal(await sessions(), 2);
  await assert.rejects(deleteRole(role.id), /masih dipakai/);
  await assert.rejects(updateStaff({ ...boss, id: s!.id }, s!.id, { active: false }), /sendiri/);
  await updateStaff(boss, s!.id, { active: false }); assert.equal(await sessions(), 0);
  await assert.rejects(staffLogin(email, "rahasia-123"), /salah/);
  const ceo = (await listRoles()).find((r) => r.code === "CEO")!;
  await assert.rejects(saveRole(ceo.id, { name: "Bukan CEO", permissions: ["content"] }), /tidak bisa diubah/); await assert.rejects(deleteRole(ceo.id), /bawaan/);
});
test("tugas standar mengikuti pesanan sekali saja dan tidak menarik mundur kartu", async () => {
  const user = randomUUID(); await query("INSERT INTO users (id) VALUES ($1)", [user]);
  const s = (await catalog()).skus.find((k) => k.code === "mug")!, design: any = { main: "Uji", sub: "", mood: "luxury", pattern: "none", layout: "center", font: "serif", ink: "#1A1A1D", accent: "#D4AF37", productColor: "#EFECE6", monogram: false, qr: "", logo: null };
  const id = await createOrder(user, { segment: "WEDDING", budget: 900_000_000, qty: s.moq, targetDate: "2030-01-01", packaging: "POLY", items: [{ sku: s, technique: s.techniques[0]!.code, size: s.sizes[0]!.label, design }] });
  await assert.rejects(tx((t) => planOrder(t, id)), /setelah DP/);
  const go = (a: any, b: any) => tx((t) => move(t, id, a, b)), at = async () => Object.fromEntries((await listTasks({ order: id })).map((t) => [t.auto_key, t.status]));
  await go("DRAFT", "PROOF_LOCKED"); await go("PROOF_LOCKED", "DP_PAID"); await tx((t) => planOrder(t, id));
  const all = await listTasks({ order: id }); assert.equal(all.length, 6); assert.equal((await at()).supply, "DOING"); assert.ok(all.every((t) => t.due_date! <= "2030-01-05"));
  await moveTask(all.find((t) => t.auto_key === "ship")!.id, { status: "REVIEW" });
  await go("DP_PAID", "PREFLIGHT"); await go("PREFLIGHT", "PRODUCTION");
  assert.deepEqual(await at(), { preflight: "DONE", supply: "DONE", make: "DOING", settle: "TODO", ship: "REVIEW", after: "TODO" });
  // Kartu otomatis tidak bisa dipindah ke pesanan lain, dan geser kartu tidak bentrok dengan perpindahan status.
  const auto = (await getTask(all.find((t) => t.auto_key === "settle")!.id))!; await editTask(auto.id, { ...auto, order_id: "", assignee_id: "" }); assert.equal((await getTask(auto.id))!.order_id, id);
  await Promise.all(Array.from({ length: 12 }, (_, n) => (n % 3 ? moveTask(all[n % 6]!.id, { status: n % 2 ? "REVIEW" : "DOING" }) : tx((t) => followOrder(t, id, "PRODUCTION")))));
  await moveTask(all.find((t) => t.auto_key === "ship")!.id, { status: "REVIEW" });
  await tx((t) => followOrder(t, id, "FINAL_PAID")); assert.equal((await at()).ship, "REVIEW");
  await tx((t) => followOrder(t, id, "DONE")); assert.ok(Object.values(await at()).every((v) => v === "DONE"));
});
test("kartu: urutan, simpan bersamaan, dan versi lama ditolak", async () => {
  const base = { note: "", kind: "GENERAL", priority: "NORMAL", due_date: "", order_id: "", assignee_id: "", checklist: [{ text: "Satu", done: false }] };
  const ids = await Promise.all(["A", "B", "C"].map(async (n) => (await addTask(boss, { ...base, title: `Kartu ${n} ${tag}` })).id));
  const order = async (col: string) => (await listTasks({ q: tag })).filter((t) => t.status === col).map((t) => t.id);
  await moveTask(ids[2]!, { status: "TODO", before: (await order("TODO")).find((i) => i !== ids[2]) }); assert.equal((await order("TODO"))[0], ids[2]);
  await Promise.all(ids.map((i) => moveTask(i, { status: "DOING" }))); assert.equal((await order("DOING")).length, 3);
  const t = (await getTask(ids[0]!))!; assert.deepEqual(t.checklist, [{ text: "Satu", done: false }]);
  const save = { ...base, title: `Baru ${tag}`, status: "DONE", rev: t.rev };
  await editTask(t.id, save); await assert.rejects(editTask(t.id, save), /diubah orang lain/); assert.equal((await getTask(t.id))!.status, "DONE");
  await assert.rejects(addTask(boss, { ...base, title: "x" }), /Judul/); await assert.rejects(moveTask(randomUUID(), { status: "DONE" }), /tidak ditemukan/);
});
