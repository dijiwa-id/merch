import { saveImage } from "@/lib/files";
import { form, route } from "@/lib/http";
import { ensureUser, limit } from "@/lib/session";

export const POST = route(async (req: Request) => {
  await limit("unggah", 100);
  await ensureUser();
  const { id, width, height } = await saveImage((await form(req)).get("file"), 5);
  return { id, width, height };
});
