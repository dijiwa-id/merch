import { Jobs } from "@/components/Job";
import { Shell } from "@/components/ui";
import { opsOrders } from "@/lib/orders";
import { staffPage } from "@/lib/session";

export const metadata = { title: "Preflight" };
export default async function Page() {
  const me = await staffPage("production");
  return <Shell title="Preflight" staff={me} meta="Skor di bawah 80 butuh alasan override sebelum masuk mesin."><Jobs me={me} orders={await opsOrders(["DP_PAID", "PREFLIGHT"])} empty="Tidak ada berkas yang menunggu pemeriksaan." /></Shell>;
}
