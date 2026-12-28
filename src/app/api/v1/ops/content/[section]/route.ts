import { saveDraft } from "@/lib/cms";
import { body, route } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";

export const PUT = route(async (req: Request, { params }: { params: Promise<{ section: string }> }) => {
  const me = await requirePerm("content");
  const { section } = await params;
  await saveDraft(section, await body(req));
  await record(me, "Menyimpan draf konten", section);
});
