import { saveDraft } from "@/lib/cms";
import { body, route } from "@/lib/http";
import { requireAdmin } from "@/lib/session";

export const PUT = route(async (req: Request, { params }: { params: Promise<{ section: string }> }) => {
  await requireAdmin();
  await saveDraft((await params).section, await body(req));
});
