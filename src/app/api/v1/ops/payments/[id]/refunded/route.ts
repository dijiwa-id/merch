import { query } from "@/lib/db";
import { HttpError, route, uuid } from "@/lib/http";
import { requireAdmin } from "@/lib/session";

export const POST = route(async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  if (!(await query("UPDATE payments SET status='REFUNDED', refunded_at=NOW() WHERE id=$1 AND status='EXTRA' RETURNING id", [uuid((await params).id)])).length) throw new HttpError(404, "Pembayaran dobel tidak ditemukan.");
  return { url: "/ops/overview/finance" };
});
