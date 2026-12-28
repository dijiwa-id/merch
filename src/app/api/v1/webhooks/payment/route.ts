import { body, route } from "@/lib/http";
import { notify } from "@/lib/notify";
import { applyNotification } from "@/lib/payments";

export const POST = route(async (req: Request) => {
  const change = await applyNotification(await body(req));
  if (change) notify(change.orderId, change.status);
});
