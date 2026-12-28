import { route } from "@/lib/http";
import { testService } from "@/lib/services";
import { requireAdmin } from "@/lib/session";

export const POST = route(async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  return testService((await params).id);
});
