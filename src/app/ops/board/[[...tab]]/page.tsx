import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { Board, TaskDialog } from "@/components/board";
import { Shell, Tabs } from "@/components/ui";
import { KINDS } from "@/lib/board";
import { query } from "@/lib/db";
import { today } from "@/lib/pricing";
import { can, type Staff } from "@/lib/roles";
import { staffPage } from "@/lib/session";
import { commentsOf, getTask, listTasks, orderFlow } from "@/lib/tasks";
import { STATUSES, STATUS_LABEL, tanggal } from "@/lib/types";

export const metadata = { title: "Papan kerja" };
type Query = Record<string, string | undefined>;
const TABS = [{ href: "/ops/board", label: "Tugas" }, { href: "/ops/board/orders", label: "Alur pesanan" }];
const SEEN = ["orders", "production", "qc", "finance", "operations"] as const;

async function Tasks({ me, q }: { me: Staff; q: Query }) {
  const filter = new URLSearchParams(["who", "kind", "order", "q", "late"].flatMap((k) => (typeof q[k] === "string" && q[k] ? [[k, q[k]]] : []))), back = `/ops/board${filter.size ? `?${filter}` : ""}`, link = `/ops/board?${filter.size ? `${filter}&` : ""}`, open = q.task === "new" ? null : q.task ? await getTask(q.task) : undefined;
  const [tasks, staff, orders, comments] = await Promise.all([listTasks({ ...Object.fromEntries(filter), late: filter.has("late") }), query<{ id: string; name: string }>("SELECT id, name FROM staff WHERE active OR id=$1 ORDER BY name", [open?.assignee_id ?? null]),
    query<{ id: string; name: string }>("SELECT id, order_number || COALESCE(', ' || COALESCE(contact_company, contact_name), '') AS name FROM orders WHERE status NOT IN ('DRAFT','DESIGNING','DONE','CANCELLED') OR id::text=ANY($1) ORDER BY target_date LIMIT 300", [[open?.order_id ?? "", q.order ?? ""]]), open ? commentsOf(open.id) : []]);
  const plain = can(me, "orders", "qc", "finance") ? orders : orders.map((o) => ({ ...o, name: o.name.split(",")[0]! }));
  return <>
    <form className="mb-5 flex flex-wrap items-center gap-2" key={back}>
      <input name="q" type="search" defaultValue={q.q} aria-label="Cari tugas" placeholder="Cari judul, pesanan, atau orang" className="field !w-full sm:!w-52" />
      <select name="who" aria-label="Penanggung jawab" defaultValue={q.who ?? ""} className="field !w-auto max-w-full"><option value="">Semua orang</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.id === me.id ? "Tugas saya" : s.name}</option>)}</select>
      <select name="kind" aria-label="Jenis" defaultValue={q.kind ?? ""} className="field !w-auto"><option value="">Semua jenis</option>{Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      <select name="order" aria-label="Pesanan" defaultValue={q.order ?? ""} className="field !w-auto max-w-56"><option value="">Semua pesanan</option>{plain.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
      <label className="flex items-center gap-2 px-2 text-sm"><input type="checkbox" name="late" value="1" defaultChecked={!!q.late} className="size-4 accent-ink" />Lewat tenggat</label>
      <button className="btn-line">Terapkan</button>{filter.size > 0 && <Link href="/ops/board" className="px-2 text-sm font-semibold text-amber underline underline-offset-4">Hapus saringan</Link>}
      <Link href={`${link}task=new`} scroll={false} className="btn sm:ml-auto">Tugas baru</Link>
    </form>
    <Board tasks={tasks} now={today()} link={link} />
    <p className="mt-2 text-xs text-ink-soft">Kolom Selesai menampilkan 14 hari terakhir. Tugas standar terbuat sendiri saat DP pesanan masuk.</p>
    {open !== undefined && <TaskDialog key={open?.id ?? "new"} task={open && { ...open, created_at: new Date(open.created_at).toISOString() }} order={q.order ?? ""} back={back} staff={staff} orders={plain} comments={comments.map((c) => ({ ...c, created_at: new Date(c.created_at).toISOString() }))} openOrder={can(me, ...SEEN)} />}
  </>;
}
async function Orders({ me }: { me: Staff }) {
  const cards = await orderFlow(), now = today(), named = can(me, "orders", "qc", "finance"), detail = can(me, ...SEEN);
  return <>
    <div className="relative -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-4 sm:-mx-7 sm:px-7">{STATUSES.slice(1).map((s) => { const col = cards.filter((c) => c.status === s); return (
      <section key={s} aria-label={STATUS_LABEL[s]} className="w-[82vw] max-w-72 shrink-0 snap-start rounded-3xl border border-sand-200 bg-sand-100 p-3"><h2 className="flex items-center justify-between gap-3 px-2 pb-3 pt-1 text-sm font-semibold">{STATUS_LABEL[s]}<span className="font-mono text-ink-muted">{col.length}</span></h2>
        <ul className="space-y-3">{col.map((c) => { const late = c.target_date < now && s !== "DISPATCHED" && s !== "DONE" && s !== "DESIGNING"; return (
          <li key={c.id} className="rounded-2xl border border-sand-200 bg-white p-4 text-sm shadow-sm">{detail ? <Link href={`/ops/orders/${c.id}`} className="font-mono font-semibold text-amber underline underline-offset-4">{c.order_number}</Link> : <span className="font-mono font-semibold">{c.order_number}</span>}
            {named && <p className="mt-1 font-semibold">{c.customer}</p>}<p className="mt-1 text-xs text-ink-muted">{c.qty.toLocaleString("id-ID")} paket: {c.items}</p>
            <p className={`mt-2 text-xs ${late ? "font-semibold text-bad" : "text-ink-muted"}`}>{late ? "Lewat, tiba sebelum" : "Tiba sebelum"} {tanggal(c.target_date)}</p>
            {c.tasks > 0 && <Link href={`/ops/board?order=${c.id}`} className="mt-3 block"><span className="flex justify-between gap-3 text-xs text-ink-muted"><span>{c.done}/{c.tasks} tugas selesai</span>{c.people && <span className="truncate">{c.people}</span>}</span><span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-sand-200"><span className="block h-full rounded-full bg-ok" style={{ width: `${(c.done / c.tasks) * 100}%` }} /></span></Link>}
          </li>); })}{col.length === 0 && <li className="rounded-2xl border border-dashed border-sand-300 p-6 text-center text-xs text-ink-soft">Kosong</li>}</ul></section>); })}</div>
    <p className="mt-2 max-w-3xl text-xs text-ink-soft">Pesanan pindah kolom sendiri saat klien membayar atau tim menyelesaikan preflight, foto QC, dan resi di halaman detailnya, jadi papan ini selalu sama dengan keadaan sebenarnya.</p>
  </>;
}
export default async function BoardPage({ params, searchParams }: { params: Promise<{ tab?: string[] }>; searchParams: Promise<Query> }) {
  const me = await staffPage("tasks"), current = ["/ops/board", ...((await params).tab ?? [])].join("/");
  if (!TABS.some((t) => t.href === current)) notFound();
  return <Shell title="Papan kerja" staff={me} meta="Pekerjaan tim dari desain sampai pesanan diterima klien."><Tabs label="Papan" tabs={TABS} current={current} />{current === TABS[0]!.href ? <Tasks me={me} q={await searchParams} /> : <Orders me={me} />}</Shell>;
}
