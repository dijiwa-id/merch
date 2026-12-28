import { notFound } from "next/navigation";
import { PrintButton } from "@/components/actions";
import { Wordmark } from "@/components/ui";
import { query } from "@/lib/db";
import { isUuid } from "@/lib/http";
import { getOrder } from "@/lib/orders";
import type { Payment } from "@/lib/payments";
import { rupiah, tanggal } from "@/lib/types";

export const metadata = { title: "Invoice", robots: { index: false } };
export default async function Invoice({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [p] = isUuid(id) ? await query<Payment & { contact_name: string; contact_company: string | null }>("SELECT p.*, o.contact_name, o.contact_company FROM payments p JOIN orders o ON o.id=p.order_id WHERE p.id=$1 AND p.status='PAID'", [id]) : [];
  if (!p) notFound();
  const o = await getOrder(p.order_id);
  return (
    <main className="mx-auto max-w-3xl p-6 sm:p-12">
      <div className="card p-6 sm:p-10">
        <div className="flex items-start justify-between gap-6"><Wordmark /><div className="text-right"><h1 className="font-serif text-3xl font-semibold">Invoice</h1><p className="font-mono text-sm">INV-{p.gateway_id}</p></div></div>
        <dl className="mt-10 grid grid-cols-2 gap-6 text-sm"><div><dt className="text-ink-muted">Untuk</dt><dd className="font-semibold">{p.contact_company && <>{p.contact_company}<br /></>}{p.contact_name}</dd></div><div className="text-right"><dt className="text-ink-muted">Dibayar pada</dt><dd className="font-semibold">{tanggal(new Date(p.paid_at!).toISOString())}</dd></div></dl>
        <table className="mt-10 w-full text-sm"><tbody className="divide-y divide-sand-200 border-y border-sand-200">
          <tr><td className="py-4">{o.qty} paket: {o.items.map((i) => i.sku.name).join(" + ")}</td><td className="py-4 text-right font-mono">{rupiah(o.total_price)}</td></tr>
          <tr className="text-base font-semibold"><td className="py-4">{p.kind === "DP" ? "DP 50% diterima" : "Pelunasan diterima"}</td><td className="py-4 text-right font-mono">{rupiah(p.amount)}</td></tr>
          {p.kind === "DP" && <tr className="text-ink-muted"><td className="py-4">Sisa setelah lolos QC</td><td className="py-4 text-right font-mono">{rupiah(o.total_price - p.amount)}</td></tr>}
        </tbody></table>
        <p className="mt-8 text-xs text-ink-soft">Bukan faktur pajak.</p>
      </div>
      <div className="mt-6 text-center"><PrintButton>Unduh PDF</PrintButton></div>
    </main>
  );
}
