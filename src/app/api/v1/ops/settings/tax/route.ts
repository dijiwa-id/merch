import { body, route } from "@/lib/http";
import { requireAdmin } from "@/lib/session";
import { saveTax } from "@/lib/taxes";

export const PUT = route(async (req: Request) => {
  await requireAdmin();
  await saveTax(await body(req));
});
