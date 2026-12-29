import { route } from "@/lib/http";
import { markRefunded, orderNumber } from "@/lib/orders";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";

export const POST = route(async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requirePerm("finance:edit"), { id } = await params;
  await markRefunded(id);
  await record(me, "Mencatat pengembalian dana", await orderNumber(id));
  return { url: `/ops/orders/${id}` };
});
