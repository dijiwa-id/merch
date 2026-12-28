import { body, route } from "@/lib/http";
import { deleteSku, restoreSku, saveSku } from "@/lib/inventory";
import { rupiah } from "@/lib/types";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";

export const PUT = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requirePerm("inventory:edit");
  const b = await body(req);
  await saveSku((await params).id, b);
  await record(me, "Mengubah produk", `${b.name}, harga dasar ${rupiah(Number(b.base_hpp) || 0)}`);
});
export const DELETE = route(async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requirePerm("inventory:edit");
  await record(me, "Menghapus produk", await deleteSku((await params).id));
});
/** Memulihkan produk yang sudah dihapus. */
export const PATCH = route(async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requirePerm("inventory:edit");
  await record(me, "Memulihkan produk", await restoreSku((await params).id));
});
