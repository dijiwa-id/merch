import { body, route } from "@/lib/http";
import { copySku } from "@/lib/inventory";
import { requireAdmin } from "@/lib/session";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const b = await body(req);
  return copySku((await params).id, b.code, b);
});
