import Link from "@/components/Link";
import { GoButton } from "@/components/actions";
import { ADMIN_NAV, Badge, Shell } from "@/components/ui";
import { query } from "@/lib/db";
import { addDays, today } from "@/lib/pricing";
import { adminPage } from "@/lib/session";
import { STATUSES, STATUS_LABEL, rupiah, tanggal, type Status } from "@/lib/types";

export const metadata = { title: "Ringkasan" };
const MONTH = "(date_trunc('month', NOW() AT TIME ZONE 'Asia/Jakarta') AT TIME ZONE 'Asia/Jakarta')";
export default async function Overview() {
  await adminPage();
  const [[sum], counts, urgent, extra, low] = await Promise.all([
    query<{ month: number; owed: number; customers: number }>(
      `SELECT (SELECT COALESCE(SUM(amount),0) FROM payments WHERE status='PAID' AND paid_at >= ${MONTH}) AS month,
        (SELECT COALESCE(SUM(total_price),0) FROM orders WHERE status NOT IN ('DRAFT','DESIGNING')) - (SELECT COALESCE(SUM(amount),0) FROM payments WHERE status='PAID' AND order_id IS NOT NULL) AS owed,
        (SELECT COUNT(*)::int FROM users WHERE consent_at >= ${MONTH}) AS customers`),
    query<{ status: Status; n: number }>("SELECT status, COUNT(*)::int AS n FROM orders GROUP BY status"),
    query<{ id: string; order_number: string; status: Status; target_date: string; contact_name: string }>(
      "SELECT id, order_number, status, target_date, contact_name FROM orders WHERE status NOT IN ('DRAFT','DESIGNING','DISPATCHED','DONE') AND target_date <= $1 ORDER BY target_date LIMIT 50", [addDays(today(), 7)]),
    query<{ id: string; gateway_id: string; amount: number; paid_at: Date; contact_name: string; contact_phone: string }>(
      "SELECT p.id, p.gateway_id, p.amount, p.paid_at, o.contact_name, o.contact_phone FROM payments p JOIN orders o ON o.id=p.order_id WHERE p.status='EXTRA' ORDER BY p.paid_at"),
    query<{ id: string; name: string; stock: number }>("SELECT id, name, stock FROM skus WHERE is_active AND (stock <= min_stock OR stock < moq) ORDER BY stock, name"),
  ]);
  const count = (s: Status) => counts.find((c) => c.status === s)?.n ?? 0;
  const running = STATUSES.slice(2, -1).reduce((n, s) => n + count(s), 0);
  return (
    <Shell title="Ringkasan" nav={ADMIN_NAV}>
      {extra.length > 0 && (
        <section className="card mb-5 p-5"><h2 className="font-serif text-2xl font-semibold text-bad">Pembayaran dobel, perlu dikembalikan</h2><p className="mt-1 text-sm text-ink-muted">Pelanggan membayar dua tagihan untuk tahap yang sama. Kembalikan uangnya lewat Midtrans atau transfer, lalu tandai selesai.</p>
          <ul className="mt-3 divide-y divide-sand-200 text-sm">{extra.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><span className="font-mono font-semibold">{p.gateway_id}</span> {rupiah(p.amount)}<span className="block text-xs text-ink-soft">{p.contact_name}, {p.contact_phone}, masuk {tanggal(new Date(p.paid_at).toISOString())}</span></span><GoButton line path={`ops/payments/${p.id}/refunded`}>Sudah dikembalikan</GoButton></li>)}</ul></section>
      )}
      {low.length > 0 && (
        <section className="card mb-5 p-5"><h2 className="font-serif text-2xl font-semibold">Stok menipis</h2><p className="mt-1 text-sm text-ink-muted">Sudah di batas stok atau di bawah minimal pesan. Angka minus berarti pesanan yang sudah DP lebih banyak dari barang yang ada.</p>
          <ul className="mt-3 divide-y divide-sand-200 text-sm">{low.map((s) => <li key={s.id}><Link href={`/ops/inventory/${s.id}`} className="flex justify-between py-2.5 underline-offset-4 hover:underline"><span>{s.name}</span><span className={`font-mono font-semibold ${s.stock < 0 ? "text-bad" : "text-amber"}`}>{s.stock} pcs</span></Link></li>)}</ul></section>
      )}
      <dl className="mb-5 grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">{[["Uang masuk bulan ini", rupiah(sum!.month)], ["Belum dibayar pelanggan", rupiah(sum!.owed)], ["Pesanan berjalan", String(running)], ["Pelanggan baru bulan ini", String(sum!.customers)]].map(([k, v]) => <div key={k} className="card !rounded-3xl p-5"><dt className="text-sm text-ink-muted">{k}</dt><dd className="mt-1 font-serif text-3xl font-semibold lining-nums">{v}</dd></div>)}</dl>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Pesanan per tahap</h2>
          <ul className="mt-3 divide-y divide-sand-200 text-sm">{STATUSES.map((s) => <li key={s}><Link href={`/ops/orders?status=${s}`} className="flex justify-between py-2.5 underline-offset-4 hover:underline"><span>{STATUS_LABEL[s]}</span><span className="font-mono font-semibold">{count(s)}</span></Link></li>)}</ul></section>
        <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Tenggat dalam 7 hari</h2><p className="mt-1 text-sm text-ink-muted">Sudah dikunci pelanggan, tetapi belum dikirim.</p>
          {urgent.length === 0 ? <p className="mt-4 text-sm">Tidak ada yang mendesak.</p> : <ul className="mt-3 divide-y divide-sand-200 text-sm">{urgent.map((o) => <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><Link href={`/orders/${o.id}`} className="font-mono font-semibold text-amber underline underline-offset-4">{o.order_number}</Link> {o.contact_name}<span className={`block text-xs ${o.target_date < today() ? "font-semibold text-bad" : "text-ink-soft"}`}>{o.target_date < today() ? "Lewat tenggat" : "Tiba sebelum"} {tanggal(o.target_date)}</span></span><Badge status={o.status} /></li>)}</ul>}</section>
      </div>
    </Shell>
  );
}
