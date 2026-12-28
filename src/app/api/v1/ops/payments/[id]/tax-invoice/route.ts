import { query } from "@/lib/db";
import { HttpError, body, route, uuid } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";
import { serial } from "@/lib/taxes";

export const PUT = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requirePerm("finance:edit");
  const [paid] = await query<{ gateway_id: string }>("UPDATE payments SET tax_invoice=$2 WHERE id=$1 AND status='PAID' AND ppn>0 RETURNING gateway_id", [uuid((await params).id), serial((await body(req)).number)]);
  if (!paid) throw new HttpError(404, "Pembayaran dengan PPN tidak ditemukan.");
  await record(me, "Mencatat nomor faktur pajak", paid.gateway_id);
});
