import { query } from "@/lib/db";
import { HttpError, body, int, route, uuid } from "@/lib/http";
import { MIN_MARGIN } from "@/lib/pricing";
import { requireAdmin } from "@/lib/session";

export const PATCH = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const b = await body(req);
  const rows = await query("UPDATE skus SET base_hpp=$2, margin_pct=$3, reject_buffer_pct=$4, moq=$5, is_active=$6 WHERE id=$1 RETURNING id",
    [uuid((await params).id), int(b.base_hpp, 0, 100_000_000, "HPP"), int(b.margin_pct, MIN_MARGIN, 89, "Margin"), int(b.reject_buffer_pct, 0, 20, "Buffer reject"), int(b.moq, 1, 10_000, "MOQ"), b.is_active === true]);
  if (!rows.length) throw new HttpError(404, "SKU tidak ditemukan.");
});
