import { createBill } from "@/lib/bills";
import { body, route } from "@/lib/http";
import { requireAdmin } from "@/lib/session";

export const POST = route(async (req: Request) => {
  await requireAdmin();
  return createBill(await body(req));
});
