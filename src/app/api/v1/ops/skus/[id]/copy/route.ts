import { body, route } from "@/lib/http";
import { copySku } from "@/lib/inventory";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requirePerm("inventory:edit");
  const b = await body(req);
  const out = await copySku((await params).id, b.code, b, b.stock);
  await record(me, "Menambah produk", b.name);
  return out;
});
