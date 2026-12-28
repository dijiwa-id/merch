import { saveImage } from "@/lib/files";
import { route } from "@/lib/http";
import { ensureUser } from "@/lib/session";

export const POST = route(async (req: Request) => {
  await ensureUser();
  const { id, width, height } = await saveImage((await req.formData()).get("file"), 5);
  return { id, width, height };
});
