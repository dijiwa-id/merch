import Link from "@/components/Link";
import { notFound, redirect } from "next/navigation";
import { CopyLink, GoButton, ReceiptForm, TestimonialForm } from "@/components/actions";
import { Receipt } from "@/components/Receipt";
import { Badge, Notice, Shell } from "@/components/ui";
import { getContent } from "@/lib/cms";
import { query } from "@/lib/db";
import { isUuid } from "@/lib/http";
import { cancelCost } from "@/lib/legal";
import { approvalOf, cancelOf, eventsOf, findOrder, proofsOf, receiptOf } from "@/lib/orders";
import { syncPayments, type Payment } from "@/lib/payments";
import { getUser, getStaff } from "@/lib/session";
import { testimonialOf } from "@/lib/testimonials";
import { STATUSES, STATUS_LABEL, TECHNIQUE_LABEL, isEditable, printed, rupiah, tanggal, thumbOf } from "@/lib/types";

export const metadata = { title: "Detail pesanan", robots: { index: false } };
const PUBLIC_STEPS = STATUSES.slice(2);

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  // Halaman ini memakai menu pelanggan; tim punya halaman detailnya sendiri.
  if (await getStaff()) redirect(`/ops/orders/${id}`);
  await syncPayments({ orderId: id });
  const o = (await findOrder(id)) ?? notFound();
  const [user, events, proofs, payments] = await Promise.all([getUser(), eventsOf(id), proofsOf(id), query<Payment>("SELECT * FROM payments WHERE order_id=$1 AND status='PAID' ORDER BY paid_at", [id])]);
  const owner = user?.id === o.user_id;
  if (isEditable(o.status) && !owner) notFound();
  const story = owner && o.status === "DONE" ? await testimonialOf(id) : undefined;
  const arrived = owner && (o.status === "DISPATCHED" || o.status === "DONE"), receipt = arrived ? await receiptOf(id) : null;
  const at = STATUSES.indexOf(o.status);
  const dp = Math.ceil(o.total_price / 2);
  const legal = (await approvalOf(id)).terms?.legal, cancel = owner && legal ? cancelCost(legal.fees, o.status, o.total_price, payments.reduce((n, p) => n + p.amount, 0)) : null;
  const off = o.status === "CANCELLED" ? await cancelOf(id) : null;
  const { documents: company } = await getContent();
  const due = o.status === "PROOF_LOCKED" ? { label: "Bayar DP 50%", amount: dp, note: "Slot mesin baru terkunci setelah DP diterima." } : o.status === "QC_APPROVED" ? { label: "Bayar pelunasan", amount: o.total_price - dp, note: "Barang sudah lolos QC dan dikirim setelah pelunasan." } : null;
  return (
    <Shell user={user} title={o.order_number} meta={<span className="flex flex-wrap items-center gap-3"><Badge status={o.status} /><span>{o.qty} paket, tiba sebelum {tanggal(o.target_date)}</span></span>}>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-5">
          {isEditable(o.status) && <Notice tone="warn">Desain belum dikunci. <Link className="font-semibold underline" href={`/studio/canvas/${o.id}`}>Lanjutkan di Studio</Link></Notice>}
          {off && <Notice tone="warn">Pesanan ini dibatalkan.{owner && off.refund > 0 && (off.refunded_on ? ` ${rupiah(off.refund)} sudah kami kembalikan pada ${tanggal(off.refunded_on)}.` : ` ${rupiah(off.refund)} akan kami kembalikan. Kirim nomor rekening Anda ke ${company.email} bila belum.`)}</Notice>}
          {o.items.map((i) => {
            const p = proofs.find((x) => x.item_id === i.id), a = i.sku.print_area_spec;
            return (
              <article key={i.id} className="card p-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <img src={p?.mockup_url ?? thumbOf(i.sku)} alt={`Mockup ${i.sku.name}`} className="aspect-square w-full rounded-2xl bg-sand-100 object-contain" />
                  <div>
                    <h2 className="font-serif text-2xl font-semibold">{i.sku.name}</h2>
                    {p && <div className="my-4 rounded-2xl p-3" style={{ background: i.technique === "LASER_ENGRAVE" || i.technique === "EMBOSS" ? "#fff" : (i.sku.surface ?? i.design.productColor) }}><img src={p.print_file_url} alt="Artwork siap cetak" className="mx-auto max-h-64 max-w-full" /></div>}
                    <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-sm"><dt className="text-ink-muted">Teks</dt><dd className="font-semibold">{printed(i.design).join(", ") || "Tanpa teks"}</dd>{i.design.qr && <><dt className="text-ink-muted">QR</dt><dd className="break-all">{i.design.qr}</dd></>}<dt className="text-ink-muted">Teknik</dt><dd>{TECHNIQUE_LABEL[i.technique]}, {i.size}</dd><dt className="text-ink-muted">Area cetak</dt><dd>{a.width_mm} × {a.height_mm} mm + bleed {a.bleed_mm} mm, {a.min_dpi} DPI</dd></dl>
                    {p && <a href={p.print_file_url} download={`${o.order_number}-${i.sku.code}.png`} className="mt-4 inline-block text-sm font-semibold text-amber underline underline-offset-4">Unduh artwork PNG</a>}
                  </div>
                </div>
              </article>
            );
          })}
          {proofs.length > 0 && <p className="text-sm leading-relaxed text-ink-muted">Final Proof disetujui pelanggan pada {tanggal(new Date(proofs[0]!.created_at).toISOString())}. Warna fisik bisa sedikit berbeda dari layar karena bahan dan mesin.</p>}
        </div>

        <div className="space-y-5">
          <div className="card space-y-4 p-5">
            {due ? <><p className="text-sm text-ink-muted">{due.label}</p><p className="font-serif text-4xl font-semibold">{rupiah(due.amount)}</p>{o.ppn > 0 && <p className="text-sm text-ink-muted">Sudah termasuk PPN. Rinciannya ada di invoice.</p>}<p className="text-sm text-ink-muted">{due.note}</p><GoButton path={`orders/${o.id}/pay`}>{due.label}</GoButton>{legal && <p className="text-xs leading-relaxed text-ink-muted">Dengan membayar, Anda melanjutkan pesanan sesuai <Link href={`/orders/${o.id}/terms`} className="font-semibold text-amber underline underline-offset-4">Syarat & Ketentuan</Link> yang sudah Anda setujui.</p>}<p className="text-xs text-ink-soft">QRIS, transfer bank, e-wallet, atau kartu. Sudah membayar? Muat ulang halaman ini untuk melihat status terbaru.</p></> : <><p className="text-sm text-ink-muted">Total pesanan</p><p className="font-serif text-4xl font-semibold">{rupiah(o.total_price)}</p>{o.ppn > 0 && <p className="text-sm text-ink-muted">Termasuk PPN {rupiah(o.ppn)}</p>}</>}
            {payments.length > 0 && <ul className="space-y-2 border-t border-sand-200 pt-4 text-sm">{payments.map((p) => <li key={p.id} className="flex justify-between gap-3"><span>{p.kind === "DP" ? "DP" : "Pelunasan"} {rupiah(p.amount)}</span><Link href={`/invoice/${p.id}`} className="font-semibold text-amber underline underline-offset-4">Invoice</Link></li>)}</ul>}
            {cancel && <details className="border-t border-sand-200 pt-4 text-sm"><summary className="font-semibold">Membatalkan pesanan</summary>
              <p className="mt-2 leading-relaxed text-ink-muted">Biaya pembatalan di tahap ini paling banyak {cancel.percent}% dari total, yaitu {rupiah(cancel.fee)}. Yang dikembalikan minimal {rupiah(cancel.refund)}. Kirim permintaan ke <a className="font-semibold text-ink underline" href={`mailto:${company.email}?subject=${encodeURIComponent(`Pembatalan ${o.order_number}`)}`}>{company.email}</a>.</p></details>}
            {o.tracking_number && <p className="border-t border-sand-200 pt-4 text-sm">Nomor resi <strong className="font-mono">{o.tracking_number}</strong></p>}
          </div>
          {receipt ? <Receipt r={receipt} /> : arrived && <ReceiptForm orderId={o.id} name={user?.profile?.name ?? ""} terms={legal ? `/orders/${o.id}/terms` : "/terms"} report={`mailto:${company.email}?subject=${encodeURIComponent(`Laporan barang ${o.order_number}`)}`} />}
          {owner && o.status === "DONE" && <TestimonialForm orderId={o.id} old={story} name={user.profile?.name ?? ""} />}
          {!isEditable(o.status) && (
            <ol className="card p-5">
              {PUBLIC_STEPS.map((s) => {
                const ev = events.findLast((e) => e.status === s), done = off ? !!ev : STATUSES.indexOf(s) <= at;
                return (
                  <li key={s} aria-current={s === o.status ? "step" : undefined} className="relative pb-5 pl-7 last:pb-0 before:absolute before:left-[5px] before:top-3 before:h-full before:w-px before:bg-sand-300 last:before:hidden">
                    <span className={`absolute left-0 top-1.5 size-3 rounded-full ${done ? "bg-ink" : "border-2 border-sand-300 bg-white"}`} />
                    <p className={`text-sm ${done ? "font-semibold" : "text-ink-soft"}`}>{STATUS_LABEL[s]}</p>
                    {ev && <p className="text-xs text-ink-soft">{tanggal(new Date(ev.created_at).toISOString())}</p>}
                    {ev?.file_id && <a href={`/api/v1/files/${ev.file_id}`} target="_blank"><img src={`/api/v1/files/${ev.file_id}`} alt="Foto QC" className="mt-2 rounded-xl" /></a>}
                  </li>
                );
              })}
            </ol>
          )}
          <div className="flex flex-wrap gap-2">
            {proofs.length > 0 && <Link href={`/orders/${o.id}/proof`} className="btn">Final Proof PDF</Link>}
            {legal && <Link href={`/orders/${o.id}/terms`} className="btn-line">Ketentuan pesanan</Link>}
            <CopyLink />
            {owner && !isEditable(o.status) && <GoButton line path={`orders/${o.id}/reorder`}>Pesan ulang</GoButton>}
          </div>
          {proofs.length > 0 && <p className="text-xs text-ink-soft">Siapa pun yang punya tautan ini bisa melihat status pesanan.</p>}
        </div>
      </div>
    </Shell>
  );
}
