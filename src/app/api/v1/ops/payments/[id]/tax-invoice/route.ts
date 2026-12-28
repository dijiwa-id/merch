import { query } from "@/lib/db";
import { HttpError, body, route, uuid } from "@/lib/http";
import { requireAdmin } from "@/lib/session";
import { serial } from "@/lib/taxes";

export const PUT = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const rows = await query("UPDATE payments SET tax_invoice=$2 WHERE id=$1 AND status='PAID' AND ppn>0 RETURNING 1", [uuid((await params).id), serial((await body(req)).number)]);
  if (!rows.length) throw new HttpError(404, "Pembayaran dengan PPN tidak ditemukan.");
});
