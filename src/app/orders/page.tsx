import Link from "@/components/Link";
import { Badge, Empty, Shell } from "@/components/ui";
import { query } from "@/lib/db";
import { listOrders } from "@/lib/orders";
import { userPage } from "@/lib/session";
import { STATUSES, STATUS_LABEL, isEditable, rupiah, tanggal, type Status } from "@/lib/types";

const STEPS = STATUSES.slice(2);
const NEXT: Partial<Record<Status, string>> = {
  PROOF_LOCKED: "Bayar DP 50% supaya slot mesin terkunci.", DP_PAID: "Berikutnya tim kami memeriksa file cetak.", PREFLIGHT: "File cetak sedang diperiksa sebelum naik mesin.",
  PRODUCTION: "Souvenir sedang dikerjakan. Berikutnya pemeriksaan kualitas.", QC_APPROVED: "Bayar pelunasan supaya barang dikirim.", FINAL_PAID: "Barang sedang disiapkan untuk dikirim.", DISPATCHED: "Barang sedang dalam perjalanan.",
};

export const metadata = { title: "Pesanan saya" };
export default async function Orders() {
  const user = await userPage("/orders");
  const orders = await listOrders({ userId: user.id });
  if (!orders.length) return <Shell user={user} title="Pesanan saya"><Empty title="Belum ada pesanan">Tentukan budget dan jumlah, lalu rancang souvenir pertama Anda. Pesanan tersimpan di akun Anda.</Empty></Shell>;
  const active = orders.filter((o) => !["DRAFT", "DESIGNING", "DONE", "CANCELLED"].includes(o.status));
  const updates = await query<{ order_id: string; at: Date }>("SELECT order_id, MAX(created_at) AS at FROM order_events WHERE order_id = ANY($1) GROUP BY order_id", [active.map((o) => o.id)]);
  return (
    <Shell user={user} title="Pesanan saya">
      <dl className="mb-5 grid gap-4 sm:grid-cols-3">
        {[["Sedang berjalan", String(active.length)], ["Masih draft", String(orders.filter((o) => isEditable(o.status)).length)], ["Nilai pesanan berjalan", rupiah(active.reduce((n, o) => n + o.total_price, 0))]].map(([k, v]) => <div key={k} className="card !rounded-3xl p-5"><dt className="text-sm text-ink-muted">{k}</dt><dd className="mt-1 font-serif text-3xl font-semibold lining-nums">{v}</dd></div>)}
      </dl>
      {active.length > 0 && (
        <section className="mb-5" aria-label="Pekerjaan berjalan">
          <ul className="grid gap-4 xl:grid-cols-2">
            {active.map((o) => {
              const at = STEPS.indexOf(o.status), pay = o.status === "PROOF_LOCKED" || o.status === "QC_APPROVED", last = updates.find((u) => u.order_id === o.id);
              return (
                <li key={o.id} className="card flex flex-col gap-4 !rounded-3xl p-5">
                  <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="font-mono font-semibold">{o.order_number}</h2><p className="text-sm text-ink-muted">{o.items.map((i) => i.sku.name).join(" + ")}, {o.qty} paket</p></div><Badge status={o.status} /></div>
                  <div role="img" aria-label={`Tahap ${at + 1} dari ${STEPS.length}: ${STATUS_LABEL[o.status]}`} className="flex gap-1">{STEPS.map((s, i) => <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= at ? "bg-ink" : "bg-sand-200"}`} />)}</div>
                  <div className="text-sm"><p className="font-semibold">{NEXT[o.status]}</p><p className="mt-1 text-ink-muted">Tahap {at + 1} dari {STEPS.length}{last && <>, diperbarui {tanggal(new Date(last.at).toISOString())}</>}. Tiba sebelum {tanggal(o.target_date)}.</p>{o.tracking_number && <p className="mt-1">Nomor resi <strong className="font-mono">{o.tracking_number}</strong></p>}</div>
                  <Link href={`/orders/${o.id}`} className={`${pay || o.status === "DISPATCHED" ? "btn" : "btn-line"} mt-auto self-start`}>{pay ? "Bayar sekarang" : o.status === "DISPATCHED" ? "Konfirmasi diterima" : "Lihat detail"}</Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <h2 className="mb-3 font-serif text-2xl font-semibold">Semua pesanan</h2>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-3xl text-sm">
          <thead className="border-b border-sand-200 bg-sand-50"><tr>{["Pesanan", "Produk", "Jumlah", "Total", "Tiba sebelum", "Status"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-sand-200">
            {orders.map((o) => (
              <tr key={o.id} className="relative hover:bg-sand-50">
                <td className="td font-mono font-semibold"><Link className="underline-offset-4 after:absolute after:inset-0 hover:underline" href={isEditable(o.status) ? `/studio/canvas/${o.id}` : `/orders/${o.id}`}>{o.order_number}</Link></td>
                <td className="td">{o.items.map((i) => i.sku.name).join(" + ")}</td><td className="td font-mono">{o.qty}</td><td className="td whitespace-nowrap font-mono">{rupiah(o.total_price)}</td><td className="td whitespace-nowrap">{tanggal(o.target_date)}</td><td className="td"><Badge status={o.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
