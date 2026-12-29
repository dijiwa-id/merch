import Link from "@/components/Link";
import { Shell } from "@/components/ui";
import { DashTabs, MonthBars, PeriodBar, Ranked, Stat, range } from "@/components/report";
import { SEGMENT_NAME, lastMonths, pct, periodOf, profit } from "@/lib/accounts";
import { query } from "@/lib/db";
import { balances, monthly, orderCosts, syncLedger } from "@/lib/ledger";
import { today } from "@/lib/pricing";
import { taxReport } from "@/lib/taxes";
import { can } from "@/lib/roles";
import { refundsDue } from "@/lib/orders";
import { staffPage } from "@/lib/session";
import { SEGMENTS, rupiah } from "@/lib/types";

export const metadata = { title: "Ringkasan bisnis" };
const day = (c: string) => `(${c} AT TIME ZONE 'Asia/Jakarta')::date`;
export default async function Overview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await staffPage("overview");
  await syncLedger();
  const now = today(), p = periodOf(await searchParams, now), months = lastMonths(now, 6);
  const counts = (r: { from: string; to: string }) => query<{ customers: number; deals: number; worth: number }>(
    `SELECT (SELECT COUNT(*)::int FROM users WHERE ${day("consent_at")} BETWEEN $1 AND $2) AS customers, COUNT(*)::int AS deals, COALESCE(SUM(total_price-ppn),0) AS worth
     FROM orders WHERE id IN (SELECT order_id FROM order_events WHERE status='DP_PAID' AND ${day("created_at")} BETWEEN $1 AND $2) AND status<>'CANCELLED'`, [r.from, r.to]).then((x) => x[0]!);
  const [cur, was, all, trend, sold, top, deals, dealsWas, refunds, [todo], { open: taxes }] = await Promise.all([
    balances(p.from, p.to), balances(p.before.from, p.before.to), balances(null, now), monthly(months, now), orderCosts(p),
    query<{ name: string; n: number; orders: number }>(`SELECT s.name, SUM(o.qty)::int AS n, COUNT(DISTINCT o.id)::int AS orders FROM order_items i JOIN orders o ON o.id=i.order_id JOIN skus s ON s.id=i.sku_id
      WHERE o.id IN (SELECT order_id FROM order_events WHERE status='DP_PAID' AND ${day("created_at")} BETWEEN $1 AND $2) AND o.status<>'CANCELLED' GROUP BY s.id ORDER BY n DESC, s.name LIMIT 6`, [p.from, p.to]),
    counts(p), counts(p.before), refundsDue(),
    query<{ extra: number; due: number; low: number; late: number; tasks: number }>(`SELECT (SELECT COUNT(*)::int FROM payments WHERE status='EXTRA') AS extra, (SELECT COUNT(*)::int FROM bills WHERE paid_on IS NULL AND void_on IS NULL AND due_date <= $1::date + 7) AS due,
      (SELECT COUNT(*)::int FROM skus WHERE is_active AND (stock <= min_stock OR stock < moq)) AS low, (SELECT COUNT(*)::int FROM orders WHERE status NOT IN ('DRAFT','DESIGNING','PROOF_LOCKED','DISPATCHED','DONE','CANCELLED') AND target_date < $1::date) AS late, (SELECT COUNT(*)::int FROM tasks WHERE NOT archived AND status<>'DONE' AND due_date < $1::date) AS tasks`, [now]),
    taxReport(now),
  ]);
  const a = profit(cur), b = profit(was);
  const tasks = ([[todo!.late, "pesanan melewati tanggal tiba", "/ops/overview/operations", "operations"], [todo!.tasks, "tugas tim lewat tenggat", "/ops/board?late=1", "tasks"], [todo!.extra + refunds.length, "pengembalian uang ke pelanggan", "/ops/overview/finance", "finance"], [todo!.due, "utang vendor jatuh tempo dalam 7 hari", "/ops/overview/finance", "finance"], [taxes.length, "setoran pajak belum dicatat", "/ops/finance/pajak", "finance"], [todo!.low, "produk stoknya menipis", "/ops/overview/operations", "operations"]] as const).filter(([n, , , p]) => n && can(me, p));
  return (
    <Shell title="Dashboard" staff={me} meta={`Ringkasan bisnis, ${range(p)}.`}>
      <DashTabs me={me} current="/ops/overview" />
      <PeriodBar path="/ops/overview" period={p} />
      <dl className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Penjualan" value={rupiah(a.revenue)} now={a.revenue} was={b.revenue} note="Diakui saat barang dikirim" />
        <Stat label="Laba kotor" value={rupiah(a.gross)} now={a.gross} was={b.gross} note={`Margin ${pct(a.gross, a.revenue)}`} />
        <Stat label="Laba bersih" value={rupiah(a.net)} now={a.net} was={b.net} note={`Margin ${pct(a.net, a.revenue)}`} bad={a.net < 0} />
        <Stat label="Kas & bank saat ini" value={rupiah(all["1-1000"] ?? 0)} bad={(all["1-1000"] ?? 0) < 0} note="Termasuk uang muka pesanan berjalan" />
        <Stat label="Pesanan baru (DP masuk)" value={String(deals.deals)} now={deals.deals} was={dealsWas.deals} />
        <Stat label="Nilai pesanan baru" value={rupiah(deals.worth)} now={deals.worth} was={dealsWas.worth} note="Sebelum PPN" />
        <Stat label="Rata-rata per pesanan" value={deals.deals ? rupiah(deals.worth / deals.deals) : "-"} now={deals.deals ? deals.worth / deals.deals : 0} was={dealsWas.deals ? dealsWas.worth / dealsWas.deals : 0} />
        <Stat label="Pelanggan baru" value={String(deals.customers)} now={deals.customers} was={dealsWas.customers} />
      </dl>
      {tasks.length > 0 && <section className="card mb-5 p-5"><h2 className="font-serif text-2xl font-semibold">Perlu perhatian</h2><ul className="mt-2 divide-y divide-sand-200 text-sm">{tasks.map(([n, label, href]) => <li key={label}><Link href={href} className="flex gap-2 py-2.5 underline-offset-4 hover:underline"><strong className="tabular-nums text-bad">{n}</strong>{label}</Link></li>)}</ul></section>}
      <MonthBars title="Penjualan dan laba bersih" note="Enam bulan terakhir." series={["Penjualan", "Laba bersih"]} rows={trend.map((m) => ({ month: m.month, values: [m.revenue, m.net] }))} />
      <div className="mt-5 grid items-start gap-5 *:min-w-0 xl:grid-cols-2">
        <Ranked title="Penjualan per segmen" empty="Belum ada pesanan yang dikirim di periode ini." rows={SEGMENTS.map((s) => { const x = sold.filter((o) => o.segment === s); return { name: SEGMENT_NAME[s], value: x.reduce((n, o) => n + o.total_price, 0), note: `${x.length} pesanan` }; }).filter((r) => r.value).sort((x, y) => y.value - x.value)} />
        <Ranked title="Produk terlaris" empty="Belum ada pesanan baru di periode ini." rows={top.map((t) => ({ name: t.name, value: t.n, note: `${t.orders} pesanan` }))} format={(n) => `${n.toLocaleString("id-ID")} pcs`} />
      </div>
    </Shell>
  );
}
