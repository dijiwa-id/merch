import { body, route, uuid } from "@/lib/http";
import { orderView } from "@/lib/orders";
import { PASS_SCORE } from "@/lib/preflight";

export const POST = route(async (req: Request) => {
  const { checks } = await orderView(uuid((await body(req)).orderId));
  return { items: checks, printReady: checks.every((c) => c.score >= PASS_SCORE) };
});
