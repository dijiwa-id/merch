import { closeCost } from "@/lib/bills";
import { route } from "@/lib/http";
import { requireAdmin } from "@/lib/session";

export const POST = route(async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  await closeCost((await params).id);
});
