import { saveImage, saveModel } from "@/lib/files";
import { form, route } from "@/lib/http";
import { requirePerm } from "@/lib/session";

export const POST = route(async (req: Request) => {
  await requirePerm("inventory:edit", "content");
  const f = await form(req);
  return { url: `/api/v1/files/${f.has("model") ? await saveModel(f.get("model")) : (await saveImage(f.get("file"), 5)).id}` };
});
