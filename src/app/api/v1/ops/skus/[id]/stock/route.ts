import { createBill } from "@/lib/bills";
import { body, route } from "@/lib/http";
import { adjustStock } from "@/lib/inventory";
import { requireAdmin } from "@/lib/session";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await params, b = await body(req);
  await (b.kind === "IN" ? createBill({ ...b, category: "STOCK", sku_id: id }) : adjustStock(id, b));
});
