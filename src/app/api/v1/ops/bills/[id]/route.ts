import { updateBill } from "@/lib/bills";
import { body, route } from "@/lib/http";
import { requireAdmin } from "@/lib/session";

export const PATCH = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  await updateBill((await params).id, await body(req));
});
