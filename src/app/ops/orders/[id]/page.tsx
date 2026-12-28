import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { Jobs } from "@/components/Job";
import { Shell, opsNav } from "@/components/ui";
import { money } from "@/components/report";
import { pct } from "@/lib/accounts";
import { query } from "@/lib/db";
import { isUuid } from "@/lib/http";
import { orderCosts, syncLedger } from "@/lib/ledger";
import { eventsOf, opsOrders, proofsOf } from "@/lib/orders";
import type { Payment } from "@/lib/payments";
import { opsPage } from "@/lib/session";
import { STATUS_LABEL, isEditable, rupiah, waktu } from "@/lib/types";

export const metadata = { title: "Detail pesanan" };
export default async function OpsOrder({ params }: { params: Promise<{ id: string }> }) {
  const role = await opsPage(), { id } = await params;
  if (!isUuid(id)) notFound();
  const [o] = await opsOrders({ id });
  if (!o) notFound();
  if (role === "admin") await syncLedger();
  const [events, proofs, payments, costs] = await Promise.all([eventsOf(id), proofsOf(id), query<Payment>("SELECT * FROM payments WHERE order_id=$1 AND status IN ('PAID','EXTRA','REFUNDED') ORDER BY paid_at", [id]), role === "admin" ? orderCosts({ orderId: id }) : []]);
  const paid = payments.filter((p) => p.status === "PAID").reduce((n, p) => n + p.amount, 0), c = costs[0], cost = c ? (c.cost_closed_on ? c.actual : c.total_cost) : 0;
  return (
    <Shell title={o.order_number} nav={opsNav(role)} meta={role === "admin" ? <Link href="/ops/orders" className="font-semibold text-amber underline underline-offset-4">Semua pesanan</Link> : undefined}>
      <Jobs orders={[o]} empty="" />
      <div className="mt-5 grid items-start gap-5 *:min-w-0 xl:grid-cols-2">
        <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Pembayaran</h2>
          <dl className="mt-3 divide-y divide-sand-200 text-sm"><Row k="Total pesanan" v={rupiah(o.total_price)} />{o.ppn > 0 && <Row k="Termasuk PPN" v={rupiah(o.ppn)} />}
            {payments.map((p) => <Row key={p.id} k={<>{p.kind === "DP" ? "DP" : "Pelunasan"}, {waktu(new Date(p.paid_at!).toISOString())}{p.status === "PAID" ? <> <Link href={`/invoice/${p.id}`} className="ml-2 font-semibold text-amber underline underline-offset-4">Invoice</Link></> : p.status === "EXTRA" ? ", dobel dan harus dikembalikan" : ", dobel dan sudah dikembalikan"}</>} v={rupiah(p.amount)} />)}<Row k="Sisa tagihan" v={rupiah(o.total_price - paid)} /></dl></section>
        {c && <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Biaya dan laba</h2>
          <dl className="mt-3 divide-y divide-sand-200 text-sm"><Row k="Penjualan sebelum PPN" v={rupiah(c.total_price)} /><Row k="Biaya standar" v={rupiah(c.total_cost)} /><Row k="Nota vendor dan stok yang sudah dicatat" v={rupiah(c.actual)} /><Row k={`${c.cost_closed_on ? "Laba kotor" : "Perkiraan laba kotor"}, margin ${pct(c.total_price - cost, c.total_price)}`} v={money(c.total_price - cost)} /></dl>
          {!c.cost_closed_on && <Link href={`/ops/finance?order=${id}`} className="btn-line mt-4">Catat nota vendor</Link>}</section>}
        <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Riwayat</h2>
          <ol className="mt-3 divide-y divide-sand-200 text-sm">{events.map((e, n) => <li key={n} className="py-2.5"><span className="font-semibold">{STATUS_LABEL[e.status]}</span><span className="block text-xs text-ink-soft">{waktu(new Date(e.created_at).toISOString())}</span>{e.note && <p className="mt-1">{e.note}</p>}{e.file_id && <a href={`/api/v1/files/${e.file_id}`} target="_blank"><img src={`/api/v1/files/${e.file_id}`} alt="Foto QC" className="mt-2 max-h-48 rounded-xl" /></a>}</li>)}</ol></section>
        {!isEditable(o.status) && <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Dokumen</h2><div className="mt-4 flex flex-wrap gap-2">{proofs.length > 0 && <Link href={`/orders/${id}/proof`} className="btn">Final Proof PDF</Link>}<Link href={`/orders/${id}/terms`} className="btn-line">Ketentuan yang disetujui</Link></div></section>}
      </div>
    </Shell>
  );
}
const Row = ({ k, v }: { k: React.ReactNode; v: string }) => <div className="flex justify-between gap-4 py-2.5"><dt className="text-ink-muted">{k}</dt><dd className="shrink-0 font-mono font-semibold">{v}</dd></div>;
