import { tx } from "@/lib/db";
import { route, uuid } from "@/lib/http";
import { orderNumber } from "@/lib/orders";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";
import { planOrder } from "@/lib/tasks";

/** Untuk pesanan yang sudah berjalan sebelum papan kerja ada. */
export const POST = route(async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requirePerm("tasks"), id = uuid((await params).id);
  await tx((t) => planOrder(t, id));
  await record(me, "Membuat tugas standar", await orderNumber(id));
  return { url: `/ops/board?order=${id}` };
});
