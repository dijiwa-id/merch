import Link from "@/components/Link";
import { Badge, Shell } from "@/components/ui";
import { DashTabs, PeriodBar, Stat, range } from "@/components/report";
import { pct, periodOf } from "@/lib/accounts";
import { query } from "@/lib/db";
import { catalog } from "@/lib/orders";
import { addDays, today } from "@/lib/pricing";
import { can } from "@/lib/roles";
import { staffPage } from "@/lib/session";
import { STATUSES, STATUS_LABEL, TECHNIQUE_LABEL, tanggal, type Status, type Technique } from "@/lib/types";

export const metadata = { title: "Dashboard operasional" };
const day = (c: string) => `(${c} AT TIME ZONE 'Asia/Jakarta')::date`;
export default async function Operations({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await staffPage("operations");
  const now = today(), p = periodOf(await searchParams, now);
  const speed = (r: { from: string; to: string }) => query<{ n: number; ontime: number; days: number | null }>(
    `SELECT COUNT(*)::int AS n, COUNT(*) FILTER (WHERE sent <= target_date)::int AS ontime, AVG(sent-paid)::float8 AS days FROM (SELECT o.target_date, ${day("MIN(e.created_at) FILTER (WHERE e.status='DISPATCHED')")} AS sent, ${day("MIN(e.created_at) FILTER (WHERE e.status='DP_PAID')")} AS paid
     FROM orders o JOIN order_events e ON e.order_id=o.id GROUP BY o.id) x WHERE sent BETWEEN $1 AND $2`, [r.from, r.to]).then((x) => x[0]!);
  const [counts, urgent, low, { capacity }, sent, before] = await Promise.all([
    query<{ status: Status; n: number }>("SELECT status, COUNT(*)::int AS n FROM orders GROUP BY status"),
    query<{ id: string; order_number: string; status: Status; target_date: string; contact_name: string }>("SELECT id, order_number, status, target_date, contact_name FROM orders WHERE status NOT IN ('DRAFT','DESIGNING','DISPATCHED','DONE','CANCELLED') AND target_date <= $1 ORDER BY target_date LIMIT 50", [addDays(now, 7)]),
    query<{ id: string; name: string; stock: number; vendor: string }>("SELECT id, name, stock, vendor FROM skus WHERE is_active AND (stock <= min_stock OR stock < moq) ORDER BY stock, name"),
    catalog(), speed(p), speed(p.before)]);
  const count = (s: Status) => counts.find((c) => c.status === s)?.n ?? 0, running = STATUSES.slice(3, -2).reduce((n, s) => n + count(s), 0);
  const machines = Object.entries(capacity).map(([t, m]) => ({ name: TECHNIQUE_LABEL[t as Technique], ...m, days: Math.ceil(m.backlog / m.daily) })).sort((a, b) => b.days - a.days || b.backlog - a.backlog);
  return (
    <Shell title="Dashboard" staff={me} meta={`Operasional, pengiriman ${range(p)}. Antrean dan stok per saat ini.`}>
      <DashTabs me={me} current="/ops/overview/operations" />
      <PeriodBar path="/ops/overview/operations" period={p} />
      <dl className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Pesanan berjalan" value={String(running)} note="Dari DP masuk sampai siap kirim" />
        <Stat label="Pesanan dikirim" value={String(sent.n)} now={sent.n} was={before.n} />
        <Stat label="Dikirim sebelum tenggat" value={pct(sent.ontime, sent.n)} note={`${sent.ontime} dari ${sent.n} pesanan`} bad={sent.n > 0 && sent.ontime / sent.n < 0.9} />
        <Stat label="Rata-rata DP sampai kirim" value={sent.days === null ? "-" : `${sent.days.toLocaleString("id-ID", { maximumFractionDigits: 1 })} hari`} now={sent.days ?? 0} was={before.days ?? 0} up={false} />
      </dl>
      <div className="gap-5 *:mb-5 *:break-inside-avoid xl:columns-2">
        <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Tenggat dalam 7 hari</h2><p className="mt-1 text-sm text-ink-muted">Sudah dikunci pelanggan, tetapi belum dikirim.</p>
          {urgent.length === 0 ? <p className="mt-4 text-sm">Tidak ada yang mendesak.</p> : <ul className="mt-3 divide-y divide-sand-200 text-sm">{urgent.map((o) => <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><Link href={`/ops/orders/${o.id}`} className="font-mono font-semibold text-amber underline underline-offset-4">{o.order_number}</Link> {can(me, "orders", "qc", "finance") && o.contact_name}<span className={`block text-xs ${o.target_date < now ? "font-semibold text-bad" : "text-ink-soft"}`}>{o.target_date < now ? "Terlambat, " : "Tiba "}{tanggal(o.target_date)}</span></span><Badge status={o.status} /></li>)}</ul>}</section>
        <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Beban mesin</h2><p className="mt-1 text-sm text-ink-muted">Antrean pesanan yang sudah DP dibanding kapasitas harian.</p>
          <ul className="mt-3 divide-y divide-sand-200 text-sm">{machines.map((m) => <li key={m.name} className="flex justify-between gap-4 py-2.5"><span>{m.name}<span className="block text-xs text-ink-soft">{m.backlog.toLocaleString("id-ID")} pcs, kapasitas {m.daily.toLocaleString("id-ID")} per hari</span></span><span className={`shrink-0 font-semibold tabular-nums ${m.days > 14 ? "text-bad" : ""}`}>{m.days ? `${m.days} hari` : "Kosong"}</span></li>)}</ul></section>
        <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Pesanan per tahap</h2>
          <ul className="mt-3 divide-y divide-sand-200 text-sm">{STATUSES.map((s) => <li key={s}><MaybeLink on={can(me, "orders")} href={`/ops/orders?status=${s}`} className="flex justify-between py-2.5 underline-offset-4 hover:underline"><span>{STATUS_LABEL[s]}</span><span className="font-mono font-semibold">{count(s)}</span></MaybeLink></li>)}</ul></section>
        <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Stok menipis</h2><p className="mt-1 text-sm text-ink-muted">Di batas stok atau di bawah minimal pesan. Angka minus berarti barang harus segera dibeli untuk pesanan yang sudah DP.</p>
          {low.length === 0 ? <p className="mt-4 text-sm">Semua stok yang dilacak masih cukup.</p> : <ul className="mt-3 divide-y divide-sand-200 text-sm">{low.map((s) => <li key={s.id}><MaybeLink on={can(me, "inventory")} href={`/ops/inventory/${s.id}`} className="flex justify-between gap-4 py-2.5 underline-offset-4 hover:underline"><span>{s.name}{s.vendor && <span className="block text-xs text-ink-soft">{s.vendor}</span>}</span><span className={`font-mono font-semibold ${s.stock < 0 ? "text-bad" : "text-amber"}`}>{s.stock} pcs</span></MaybeLink></li>)}</ul>}</section>
      </div>
    </Shell>
  );
}
const MaybeLink = ({ on, href, className, children }: { on: boolean; href: string; className: string; children: React.ReactNode }) => (on ? <Link href={href} className={className}>{children}</Link> : <span className={className.replace("hover:underline", "")}>{children}</span>);
