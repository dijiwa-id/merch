import Link from "@/components/Link";
import { Empty, Shell } from "@/components/ui";
import { query } from "@/lib/db";
import type { CreditPayment, Payment } from "@/lib/payments";
import { listOrders } from "@/lib/orders";
import { userPage } from "@/lib/session";
import { isEditable, rupiah, tanggal } from "@/lib/types";

export const metadata = { title: "Finance & invoice" };
export default async function Finance() {
  const user = await userPage("/finance");
  const orders = (await listOrders({ userId: user.id })).filter((o) => !isEditable(o.status));
  const paid = orders.length ? await query<Payment>("SELECT * FROM payments WHERE status='PAID' AND order_id = ANY($1) ORDER BY paid_at DESC", [orders.map((o) => o.id)]) : [];
  const bought = await query<CreditPayment>("SELECT * FROM payments WHERE user_id=$1 AND kind='CREDIT' AND status='PAID' ORDER BY paid_at DESC", [user.id]);
  const credits = bought.length > 0 && (
    <section className="card mt-5 p-5">
      <h2 className="font-serif text-2xl font-semibold">Pembelian kredit AI</h2>
      <ul className="mt-3 divide-y divide-sand-200 text-sm">{bought.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3"><span>{p.credits} kredit, lunas {tanggal(new Date(p.paid_at!).toISOString())}</span><span className="font-mono">{rupiah(p.amount)}{p.ppn > 0 && <span className="font-sans text-xs text-ink-soft">, termasuk PPN {rupiah(p.ppn)}</span>}</span></li>)}</ul>
    </section>
  );
  if (!orders.length) return <Shell user={user} title="Finance & invoice"><Empty title="Belum ada tagihan">Tagihan DP muncul di sini setelah Anda mengunci Final Proof.</Empty>{credits}</Shell>;
  const live = orders.filter((o) => o.status !== "CANCELLED"), total = live.reduce((n, o) => n + o.total_price, 0), done = paid.filter((p) => live.some((o) => o.id === p.order_id)).reduce((n, p) => n + p.amount, 0);
  return (
    <Shell user={user} title="Finance & invoice">
      <dl className="mb-5 grid gap-4 md:grid-cols-3">{[["Total tagihan", total, ""], ["Sudah dibayar", done, "text-ok"], ["Sisa", total - done, "text-amber"]].map(([k, v, c]) => <div key={k as string} className="card !rounded-3xl p-5"><dt className="text-sm text-ink-muted">{k}</dt><dd className={`mt-1 font-mono text-2xl font-semibold ${c}`}>{rupiah(v as number)}</dd></div>)}</dl>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-2xl text-sm">
          <thead className="border-b border-sand-200 bg-sand-50"><tr>{["Invoice", "Keterangan", "Nominal", "Status", ""].map((h, i) => <th key={i} className="th">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-sand-200">
            {orders.flatMap((o) => (["DP", "FINAL"] as const).map((kind) => {
              const p = paid.find((x) => x.order_id === o.id && x.kind === kind), dp = Math.ceil(o.total_price / 2);
              if (!p && o.status === "CANCELLED") return null;
              return (
                <tr key={o.id + kind}><td className="td font-mono font-semibold">INV-{o.order_number}-{kind}</td><td className="td">{kind === "DP" ? "DP 50%" : "Pelunasan"}, {o.items.map((i) => i.sku.name).join(" + ")}</td><td className="td whitespace-nowrap font-mono">{rupiah(kind === "DP" ? dp : o.total_price - dp)}{o.ppn > 0 && <span className="block font-sans text-xs text-ink-soft">termasuk PPN</span>}</td>
                  <td className="td">{p ? `Lunas ${tanggal(new Date(p.paid_at!).toISOString())}${o.status === "CANCELLED" ? ", pesanan dibatalkan" : ""}` : (kind === "DP" ? o.status === "PROOF_LOCKED" : o.status === "QC_APPROVED") ? "Bisa dibayar" : "Setelah lolos QC"}</td>
                  <td className="td text-right"><Link className="font-semibold text-amber underline underline-offset-4" href={p ? `/invoice/${p.id}` : `/orders/${o.id}`}>{p ? "Invoice" : "Pesanan"}</Link></td></tr>
              );
            }))}
          </tbody>
        </table>
      </div>
      {credits}
    </Shell>
  );
}
