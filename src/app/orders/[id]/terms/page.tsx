import { notFound } from "next/navigation";
import { LegalPage } from "@/components/Legal";
import { getContent } from "@/lib/cms";
import { isUuid } from "@/lib/http";
import { approvalOf, getOrder } from "@/lib/orders";

export const metadata = { title: "Ketentuan pesanan", robots: { index: false } };
/** Salinan yang disetujui saat proof dikunci; tidak ikut berubah saat ketentuan di CMS diperbarui. */
export default async function OrderTerms({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const order = await getOrder(id).catch(() => notFound());
  const [{ terms }, { documents }] = await Promise.all([approvalOf(id), getContent()]);
  if (!terms?.legal) notFound();
  return <LegalPage doc={terms.legal} company={documents} version={terms.version} order={order.order_number} />;
}
