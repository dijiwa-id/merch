import { body, route } from "@/lib/http";
import { saveSku } from "@/lib/inventory";
import { requireAdmin } from "@/lib/session";

export const PUT = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  await saveSku((await params).id, await body(req));
});
