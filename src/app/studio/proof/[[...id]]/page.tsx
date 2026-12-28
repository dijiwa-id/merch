import { ProofForm } from "@/components/ProofForm";
import { Shell } from "@/components/ui";
import { getContent, termsVersion } from "@/lib/cms";
import { studioOrder } from "@/lib/latest";
import { lastShipping, orderView } from "@/lib/orders";

export const metadata = { title: "Final Proof" };
export default async function ProofPage({ params }: { params: Promise<{ id?: string[] }> }) {
  const { user, order } = await studioOrder((await params).id, "proof");
  const content = await getContent();
  return <Shell user={user} title="Final Proof" meta={<>Pesanan <span className="font-mono text-ink">{order.order_number}</span>. Garis putus-putus menandai batas aman cetak.</>}><ProofForm terms={content.documents.terms} version={termsVersion(content)} contact={user.profile} ship={await lastShipping(user.id)} view={await orderView(order.id)} /></Shell>;
}
