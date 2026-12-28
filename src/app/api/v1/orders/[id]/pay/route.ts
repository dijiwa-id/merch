import { HttpError, origin, route } from "@/lib/http";
import { getStaff } from "@/lib/session";
import { startPayment } from "@/lib/payments";

// Tidak menuntut pemilik sesi: pemegang tautan lacak (misalnya bagian keuangan) boleh membayar.
export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  if (await getStaff()) throw new HttpError(403, "Pembayaran hanya bisa dilakukan pelanggan.");
  return { url: await startPayment((await params).id, origin(req)) };
});
