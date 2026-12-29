import Link from "@/components/Link";
import { GoButton } from "@/components/actions";
import { BillActions } from "@/components/finance";
import { Notice, Shell } from "@/components/ui";
import { DashTabs, MonthBars, PeriodBar, Ranked, Sheet, Stat, range } from "@/components/report";
import { CATEGORIES, lastMonths, pct, periodOf, profit, rowsOf } from "@/lib/accounts";
import { listBills } from "@/lib/bills";
import { query } from "@/lib/db";
import { balanceSheet, balances, monthly, orderCosts, syncLedger } from "@/lib/ledger";
import { today } from "@/lib/pricing";
import { taxReport } from "@/lib/taxes";
import { can } from "@/lib/roles";
import { refundsDue } from "@/lib/orders";
import { staffPage } from "@/lib/session";
import { rupiah, tanggal } from "@/lib/types";

export const metadata = { title: "Dashboard keuangan" };
export default async function FinanceDashboard({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await staffPage("finance"), edit = can(me, "finance:edit");
  await syncLedger();
  const now = today(), p = periodOf(await searchParams, now);
  const [cur, was, sheet, trend, open, costs, extra, refunds, [owed], { open: taxes, rows: months }] = await Promise.all([balances(p.from, p.to), balances(p.before.from, p.before.to), balanceSheet(now), monthly(lastMonths(now, 6), now), listBills("OPEN"), orderCosts("OPEN"),
    query<{ id: string; gateway_id: string; amount: number; paid_at: Date; contact_name: string; contact_phone: string }>("SELECT p.id, p.gateway_id, p.amount, p.paid_at, o.contact_name, o.contact_phone FROM payments p JOIN orders o ON o.id=p.order_id WHERE p.status='EXTRA' ORDER BY p.paid_at"),
    refundsDue(), query<{ n: number }>("SELECT COALESCE(SUM(o.total_price - COALESCE((SELECT SUM(amount) FROM payments WHERE order_id=o.id AND status='PAID'),0)),0) AS n FROM orders o WHERE o.status IN ('DP_PAID','PREFLIGHT','PRODUCTION','QC_APPROVED')"), taxReport(now)]);
  const income = months.filter((m) => m.month >= p.from.slice(0, 7) && m.month <= p.to.slice(0, 7)).reduce((n, m) => n + m.left.income, 0);
  const a = profit(cur), b = profit(was), of = (rows: [string, number][], name: string) => rows.find(([k]) => k === name)![1];
  const debt = of(sheet.debts, "Utang vendor"), late = open.filter((x) => x.due_date && x.due_date < now), pending = costs.filter((o) => o.sent || o.status === "CANCELLED");
  return (
    <Shell title="Dashboard" staff={me} meta={`Keuangan, ${range(p)}. Saldo per hari ini.`}>
      <DashTabs me={me} current="/ops/overview/finance" />
      <PeriodBar path="/ops/overview/finance" period={p} />
      {!sheet.balanced && <div className="mb-5"><Notice>Neraca tidak seimbang. Jangan pakai laporan ini sampai penyebabnya ditemukan.</Notice></div>}
      {extra.length + refunds.length > 0 && (
        <section className="card mb-5 p-5"><h2 className="font-serif text-2xl font-semibold text-bad">Uang pelanggan yang perlu dikembalikan</h2><p className="mt-1 text-sm text-ink-muted">Dari pesanan yang dibatalkan, atau tagihan yang dibayar dua kali maupun setelah pembatalan. Kembalikan uangnya lewat Midtrans atau transfer, lalu tandai selesai.</p>
          <ul className="mt-3 divide-y divide-sand-200 text-sm">{extra.map((x) => <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><span className="font-mono font-semibold">{x.gateway_id}</span> {rupiah(x.amount)}<span className="block text-xs text-ink-soft">{x.contact_name}, {x.contact_phone}, masuk {tanggal(new Date(x.paid_at).toISOString())}</span></span>{edit && <GoButton path={`ops/payments/${x.id}/refunded`} line>Sudah dikembalikan</GoButton>}</li>)}{refunds.map((x) => <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><Link href={`/ops/orders/${x.id}`} className="font-mono font-semibold text-amber underline underline-offset-4">{x.order_number}</Link> {rupiah(x.amount)}<span className="block text-xs text-ink-soft">{x.contact_name}, {x.contact_phone}, pesanan dibatalkan</span></span>{edit && <GoButton path={`ops/orders/${x.id}/refunded`} line>Sudah dikembalikan</GoButton>}</li>)}</ul></section>
      )}
      <dl className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Kas & bank" value={rupiah(of(sheet.assets, "Kas & bank"))} bad={of(sheet.assets, "Kas & bank") < 0} note={`Di luar uang muka pelanggan: ${rupiah(of(sheet.assets, "Kas & bank") - of(sheet.debts, "Uang muka pelanggan"))}`} />
        <Stat label="Uang muka pelanggan" value={rupiah(of(sheet.debts, "Uang muka pelanggan"))} note="Kewajiban sampai barang dikirim" />
        <Stat label="Sisa tagihan pelanggan" value={rupiah(owed!.n)} note="Pelunasan pesanan yang sudah DP" />
        <Stat label="Utang vendor" value={rupiah(debt)} bad={late.length > 0} note={late.length ? `${late.length} nota lewat jatuh tempo` : "Tidak ada yang lewat jatuh tempo"} />
      </dl>
      <div className="grid items-start gap-5 *:min-w-0 xl:grid-cols-2">
        <MonthBars title="Kas masuk dan keluar" note="Enam bulan terakhir." series={["Kas masuk", "Kas keluar"]} rows={trend.map((m) => ({ month: m.month, values: [m.cashIn, m.cashOut] }))} />
        <section className="card p-5"><div className="flex flex-wrap items-baseline justify-between gap-3"><h2 className="font-serif text-2xl font-semibold">Laba rugi</h2><Link href={`/ops/finance/laba-rugi?p=${p.id}${p.id === "custom" ? `&from=${p.from}&to=${p.to}` : ""}`} className="text-sm font-semibold text-amber underline underline-offset-4">Laporan lengkap</Link></div>
          <div className="overflow-x-auto"><table className="mt-2 w-full text-sm"><thead><tr className="text-xs text-ink-muted"><th /><th className="py-2 pl-4 text-right font-semibold">Periode ini</th><th className="py-2 pl-4 text-right font-semibold">Sebelumnya</th></tr></thead>
            <Sheet cols={2} rows={[{ name: "Pendapatan", values: [a.revenue, b.revenue] }, { name: "HPP", values: [-a.cogs, -b.cogs] }]} total={{ name: "Laba kotor", values: [a.gross, b.gross] }} />
            <Sheet cols={2} rows={[{ name: "Biaya usaha", values: [-a.expense, -b.expense] }, { name: "Pajak", values: [-a.tax, -b.tax] }]} total={{ name: "Laba bersih", values: [a.net, b.net], strong: true }} /></table></div>
          <p className="mt-3 text-xs text-ink-soft">Margin kotor {pct(a.gross, a.revenue)}, margin bersih {pct(a.net, a.revenue)}.{income > 0 && ` Belum termasuk PPh final ${rupiah(income)} yang belum dicatat.`}</p></section>
        <Ranked title="Biaya usaha terbesar" empty="Belum ada biaya usaha di periode ini." rows={rowsOf(cur, "6", 1).filter((r) => r.amount > 0).sort((x, y) => y.amount - x.amount).slice(0, 6).map((r) => ({ name: r.name, value: r.amount }))} />
        <section className="card p-5"><div className="flex flex-wrap items-baseline justify-between gap-3"><h2 className="font-serif text-2xl font-semibold">Utang vendor</h2><Link href="/ops/finance" className="text-sm font-semibold text-amber underline underline-offset-4">Catat transaksi</Link></div>
          {open.length === 0 ? <p className="mt-4 text-sm">Semua nota sudah lunas.</p> : <ul className="mt-3 divide-y divide-sand-200 text-sm">{open.slice(0, 8).map((x) => <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><span className="font-semibold">{x.vendor || CATEGORIES[x.category].label}</span> <span className="font-mono">{rupiah(x.payable)}</span><span className={`block text-xs ${x.due_date! < now ? "font-semibold text-bad" : "text-ink-soft"}`}>{x.due_date! < now ? "Lewat jatuh tempo" : "Jatuh tempo"} {tanggal(x.due_date!)}</span></span>{edit && <BillActions id={x.id} open name={`nota ${x.vendor || CATEGORIES[x.category].label}`} />}</li>)}</ul>}
          {open.length > 8 && <p className="mt-2 text-xs text-ink-soft">{open.length - 8} nota lain ada di Keuangan, Transaksi.</p>}</section>
        {taxes.length > 0 && <section className="card p-5 xl:col-span-2"><div className="flex flex-wrap items-baseline justify-between gap-3"><h2 className="font-serif text-2xl font-semibold">Pajak yang harus disetor</h2><Link href="/ops/finance/pajak" className="text-sm font-semibold text-amber underline underline-offset-4">Rekap pajak</Link></div><ul className="mt-3 divide-y divide-sand-200 text-sm">{taxes.map((t) => <li key={t.category + t.month} className="flex justify-between gap-4 py-2.5"><span>{t.label} {new Date(`${t.month}-01`).toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" })}<span className={`block text-xs ${t.due < now ? "font-semibold text-bad" : "text-ink-soft"}`}>{t.due < now ? "Lewat jatuh tempo" : "Paling lambat"} {tanggal(t.due)}</span></span><span className="font-mono font-semibold">{rupiah(t.amount)}</span></li>)}</ul></section>}
        {pending.length > 0 && <section className="card p-5 xl:col-span-2"><h2 className="font-serif text-2xl font-semibold">Biaya pesanan yang belum ditutup</h2><p className="mt-1 text-sm text-ink-muted">{pending.length} pesanan sudah dikirim atau dibatalkan. Labanya masih memakai biaya standar sampai semua nota vendor dicatat dan biayanya ditutup.</p><Link href="/ops/finance/laba-pesanan" className="btn-line mt-4">Periksa per pesanan</Link></section>}
      </div>
    </Shell>
  );
}
