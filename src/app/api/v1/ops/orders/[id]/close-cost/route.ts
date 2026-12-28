import { closeCost } from "@/lib/bills";
import { orderNumber } from "@/lib/orders";
import { route } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";

export const POST = route(async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requirePerm("finance:edit");
  const { id } = await params;
  await closeCost(id);
  await record(me, "Menutup biaya pesanan", await orderNumber(id));
});
