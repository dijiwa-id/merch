import { notFound } from "next/navigation";
import { GoButton } from "@/components/actions";
import { Wordmark } from "@/components/ui";
import { query } from "@/lib/db";
import { isUuid } from "@/lib/http";
import { simulated, type Payment } from "@/lib/payments";
import { rupiah } from "@/lib/types";

export const metadata = { title: "Simulasi pembayaran", robots: { index: false } };
export default async function Pay({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [p] = simulated() && isUuid(id) ? await query<Payment>("SELECT * FROM payments WHERE id=$1 AND status='PENDING'", [id]) : [];
  if (!p) notFound();
  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <div className="card w-full max-w-md space-y-4 p-8 text-center">
        <Wordmark />
        <p className="rounded-xl bg-amber-soft px-4 py-2.5 text-sm font-semibold text-amber">Simulasi. Tidak ada uang yang berpindah.</p>
        <p className="font-mono text-sm text-ink-muted">{p.gateway_id}</p><h1 className="font-serif text-5xl font-semibold">{rupiah(p.amount)}</h1>
        <GoButton path={`payments/${p.id}/simulate`}>Tandai sudah dibayar</GoButton>
      </div>
    </main>
  );
}
