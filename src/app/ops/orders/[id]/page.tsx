import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { CancelForm, GoButton } from "@/components/actions";
import { Jobs } from "@/components/Job";
import { Receipt } from "@/components/Receipt";
import { Shell } from "@/components/ui";
import { money } from "@/components/report";
import { pct } from "@/lib/accounts";
import { query } from "@/lib/db";
import { isUuid } from "@/lib/http";
import { orderCosts, syncLedger } from "@/lib/ledger";
import { canCancel, cancelOf, eventsOf, opsOrders, proofsOf, receiptOf } from "@/lib/orders";
import type { Payment } from "@/lib/payments";
import { COLUMNS } from "@/lib/board";
import { listTasks } from "@/lib/tasks";
import { can } from "@/lib/roles";
import { staffPage } from "@/lib/session";
import { STATUS_LABEL, isEditable, rupiah, tanggal, waktu } from "@/lib/types";

export const metadata = { title: "Detail pesanan" };
export default async function OpsOrder({ params }: { params: Promise<{ id: string }> }) {
  const me = await staffPage("orders", "production", "qc", "finance", "operations"), { id } = await params;
  if (!isUuid(id)) notFound();
  const [o] = await opsOrders({ id });
  if (!o) notFound();
  const profits = can(me, "finance"), bills = can(me, "orders", "finance");
  if (profits) await syncLedger();
  const [cancel, events, proofs, payments, costs, tasks, receipt] = await Promise.all([cancelOf(id), eventsOf(id), proofsOf(id), query<Payment>("SELECT * FROM payments WHERE order_id=$1 AND status IN ('PAID','EXTRA','REFUNDED') ORDER BY paid_at", [id]), profits ? orderCosts({ orderId: id }) : [], listTasks({ order: id }), receiptOf(id)]);
  const paid = payments.filter((p) => p.status === "PAID").reduce((n, p) => n + p.amount, 0), c = costs[0], cost = c ? (c.cost_closed_on ? c.actual : c.total_cost) : 0;
  return (
    <Shell title={o.order_number} staff={me} meta={can(me, "orders") ? <Link href="/ops/orders" className="font-semibold text-amber underline underline-offset-4">Semua pesanan</Link> : undefined}>
      <Jobs me={me} orders={[o]} empty="" />
      <div className="mt-5 grid items-start gap-5 *:min-w-0 xl:grid-cols-2">
        {receipt ? <Receipt r={receipt} /> : (o.status === "DISPATCHED" || o.status === "DONE") && <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Bukti penerimaan</h2><p className="mt-2 text-sm text-ink-muted">Pelanggan belum mengonfirmasi penerimaan.</p></section>}
        {bills && <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Pembayaran</h2>
          <dl className="mt-3 divide-y divide-sand-200 text-sm"><Row k="Total pesanan" v={rupiah(o.total_price)} />{o.ppn > 0 && <Row k="Termasuk PPN" v={rupiah(o.ppn)} />}
            {payments.map((p) => <Row key={p.id} k={<>{p.kind === "DP" ? "DP" : "Pelunasan"}, {waktu(new Date(p.paid_at!).toISOString())}{p.status === "PAID" ? <> <Link href={`/invoice/${p.id}`} className="ml-2 font-semibold text-amber underline underline-offset-4">Invoice</Link></> : p.status === "EXTRA" ? ", berlebih dan harus dikembalikan" : ", berlebih dan sudah dikembalikan"}</>} v={rupiah(p.amount)} />)}{cancel.fee === null ? <Row k="Sisa tagihan" v={rupiah(o.total_price - paid)} /> : <><Row k="Biaya pembatalan" v={rupiah(cancel.fee)} /><Row k={cancel.refunded_on ? `Dikembalikan ke pelanggan, ${tanggal(cancel.refunded_on)}` : "Harus dikembalikan ke pelanggan"} v={rupiah(cancel.refund)} /></>}</dl>
          {cancel.fee !== null && cancel.refund > 0 && !cancel.refunded_on && can(me, "finance:edit") && <div className="mt-4"><GoButton path={`ops/orders/${id}/refunded`} line>Sudah dikembalikan</GoButton></div>}</section>}
        {canCancel(o.status) && can(me, "finance:edit") && <details className="card p-5"><summary className="font-serif text-2xl font-semibold">Batalkan pesanan</summary><CancelForm key={o.status} id={id} name={o.order_number} status={o.status} paid={cancel.paid} max={cancel.max} /></details>}
        {c && <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Biaya dan laba</h2>
          <dl className="mt-3 divide-y divide-sand-200 text-sm"><Row k={cancel.fee === null ? "Penjualan sebelum PPN" : "Biaya pembatalan"} v={rupiah(c.total_price)} /><Row k="Biaya standar" v={rupiah(c.total_cost)} /><Row k="Nota vendor dan stok yang sudah dicatat" v={rupiah(c.actual)} /><Row k={`${c.cost_closed_on ? "Laba kotor" : "Perkiraan laba kotor"}, margin ${pct(c.total_price - cost, c.total_price)}`} v={money(c.total_price - cost)} /></dl>
          {!c.cost_closed_on && can(me, "finance:edit") && <Link href={`/ops/finance?order=${id}`} className="btn-line mt-4">Catat nota vendor</Link>}</section>}
        {can(me, "tasks") && !isEditable(o.status) && o.status !== "PROOF_LOCKED" && <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Tugas</h2>
          {tasks.length > 0 && <ul className="mb-4 mt-3 divide-y divide-sand-200 text-sm">{tasks.map((t) => <li key={t.id} className="flex justify-between gap-4 py-2.5"><Link href={`/ops/board?order=${id}&task=${t.id}`} className="underline-offset-4 hover:underline">{t.title}<span className="block text-xs text-ink-soft">{t.assignee ?? "Belum ada penanggung jawab"}{t.due_date && `, tenggat ${tanggal(t.due_date)}`}</span></Link><span className={`shrink-0 font-semibold ${t.status === "DONE" ? "text-ok" : "text-ink-muted"}`}>{COLUMNS[t.status]}</span></li>)}</ul>}
          <div className="mt-4 flex flex-wrap gap-2">{o.status !== "CANCELLED" && !tasks.some((t) => t.auto_key) && <GoButton path={`ops/orders/${id}/tasks`}>Buat tugas standar</GoButton>}<Link href={`/ops/board?order=${id}&task=new`} className="btn-line">Tambah tugas</Link></div></section>}
        <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Riwayat</h2>
          <ol className="mt-3 divide-y divide-sand-200 text-sm">{events.map((e, n) => <li key={n} className="py-2.5"><span className="font-semibold">{STATUS_LABEL[e.status]}</span><span className="block text-xs text-ink-soft">{waktu(new Date(e.created_at).toISOString())}{e.actor && ` oleh ${e.actor}`}</span>{e.note && <p className="mt-1">{e.note}</p>}{e.file_id && <a href={`/api/v1/files/${e.file_id}`} target="_blank"><img src={`/api/v1/files/${e.file_id}`} alt="Foto QC" className="mt-2 max-h-48 rounded-xl" /></a>}</li>)}</ol></section>
        {!isEditable(o.status) && <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Dokumen</h2><div className="mt-4 flex flex-wrap gap-2">{proofs.length > 0 && <Link href={`/orders/${id}/proof`} className="btn">Final Proof PDF</Link>}<Link href={`/orders/${id}/terms`} className="btn-line">Ketentuan yang disetujui</Link></div></section>}
      </div>
    </Shell>
  );
}
const Row = ({ k, v }: { k: React.ReactNode; v: string }) => <div className="flex justify-between gap-4 py-2.5"><dt className="text-ink-muted">{k}</dt><dd className="shrink-0 font-mono font-semibold">{v}</dd></div>;
