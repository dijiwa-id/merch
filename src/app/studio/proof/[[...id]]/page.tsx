import { ProofForm } from "@/components/ProofForm";
import { Shell } from "@/components/ui";
import { studioOrder } from "@/lib/latest";
import { orderView } from "@/lib/orders";

export const metadata = { title: "Final Proof" };
export default async function ProofPage({ params }: { params: Promise<{ id?: string[] }> }) {
  const { user, order } = await studioOrder((await params).id, "proof");
  return <Shell title="Final Proof" meta={<>Pesanan <span className="font-mono text-ink">{order.order_number}</span>. Garis putus-putus menandai batas aman cetak.</>}><ProofForm contact={user.profile} view={await orderView(order.id)} /></Shell>;
}
