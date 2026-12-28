import { route } from "@/lib/http";
import { notify } from "@/lib/notify";
import { simulatePaid } from "@/lib/payments";

export const POST = route(async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { url, change } = await simulatePaid((await params).id);
  if (change) notify(change.orderId, change.status);
  return { url };
});
