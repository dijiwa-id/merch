import { body, route } from "@/lib/http";
import { notify } from "@/lib/notify";
import { cancelOrder, orderNumber } from "@/lib/orders";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requirePerm("finance:edit"), { id } = await params, b = await body(req);
  await cancelOrder(id, { status: b.status, fee: b.fee, note: b.note, by: `${me.name}, ${me.role}` });
  await record(me, "Membatalkan pesanan", await orderNumber(id));
  notify(id, "CANCELLED");
});
