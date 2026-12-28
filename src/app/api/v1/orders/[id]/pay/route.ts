import { route } from "@/lib/http";
import { startPayment } from "@/lib/payments";

// Tidak menuntut pemilik sesi: pemegang tautan lacak (misalnya bagian keuangan) boleh membayar.
export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => ({ url: await startPayment((await params).id, new URL(req.url).origin) }));
