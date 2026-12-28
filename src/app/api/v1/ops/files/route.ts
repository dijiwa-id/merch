import { saveImage, saveModel } from "@/lib/files";
import { route } from "@/lib/http";
import { requireAdmin } from "@/lib/session";

export const POST = route(async (req: Request) => {
  await requireAdmin();
  const f = await req.formData();
  return { url: `/api/v1/files/${f.has("model") ? await saveModel(f.get("model")) : (await saveImage(f.get("file"), 5)).id}` };
});
