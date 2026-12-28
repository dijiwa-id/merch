import { body, route } from "@/lib/http";
import { adjustStock } from "@/lib/inventory";
import { requireAdmin } from "@/lib/session";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  await adjustStock((await params).id, await body(req));
});
