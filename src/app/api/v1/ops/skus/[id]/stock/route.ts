import { query } from "@/lib/db";
import { createBill } from "@/lib/bills";
import { body, route } from "@/lib/http";
import { adjustStock } from "@/lib/inventory";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requirePerm("inventory:edit");
  const { id } = await params, b = await body(req);
  await (b.kind === "IN" ? createBill({ ...b, category: "STOCK", sku_id: id }) : adjustStock(id, b));
  const [sku] = await query<{ name: string; stock: number | null }>("SELECT name, stock FROM skus WHERE id=$1", [id]);
  await record(me, b.kind === "IN" ? "Mencatat barang masuk" : "Mengubah stok", `${sku?.name}, sisa ${sku?.stock ?? "tidak dilacak"}`);
});
