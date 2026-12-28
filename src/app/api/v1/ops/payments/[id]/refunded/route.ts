import { query } from "@/lib/db";
import { HttpError, route, uuid } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";

export const POST = route(async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requirePerm("finance:edit");
  const [paid] = await query<{ gateway_id: string }>("UPDATE payments SET status='REFUNDED', refunded_at=NOW() WHERE id=$1 AND status='EXTRA' RETURNING gateway_id", [uuid((await params).id)]);
  if (!paid) throw new HttpError(404, "Pembayaran dobel tidak ditemukan.");
  await record(me, "Mencatat pengembalian dana", paid.gateway_id);
  return { url: "/ops/overview/finance" };
});
