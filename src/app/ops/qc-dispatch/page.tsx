import { Jobs } from "@/components/Job";
import { Shell, opsNav } from "@/components/ui";
import { opsOrders } from "@/lib/orders";
import { opsPage } from "@/lib/session";

export const metadata = { title: "QC & pengiriman" };
export default async function Page() {
  const role = await opsPage();
  return <Shell title="QC & pengiriman" nav={opsNav(role)} meta="Foto QC membuka tagihan pelunasan; resi terkirim ke halaman pelanggan."><Jobs orders={await opsOrders(["PRODUCTION", "QC_APPROVED", "FINAL_PAID", "DISPATCHED"])} empty="Tidak ada pesanan di tahap QC atau pengiriman." /></Shell>;
}
