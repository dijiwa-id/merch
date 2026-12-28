import { Jobs } from "@/components/Job";
import { Shell, opsNav } from "@/components/ui";
import { opsOrders } from "@/lib/orders";
import { opsPage } from "@/lib/session";

export const metadata = { title: "Preflight" };
export default async function Page() {
  const role = await opsPage();
  return <Shell title="Preflight" nav={opsNav(role)} meta="Skor di bawah 80 butuh alasan override sebelum masuk mesin."><Jobs orders={await opsOrders(["DP_PAID", "PREFLIGHT"])} empty="Tidak ada berkas yang menunggu pemeriksaan." /></Shell>;
}
