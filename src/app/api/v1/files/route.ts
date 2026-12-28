import { saveImage } from "@/lib/files";
import { form, route } from "@/lib/http";
import { ensureUser, getUser, limit } from "@/lib/session";

export const POST = route(async (req: Request) => {
  // Tamu belum punya akun, jadi jatahnya kecil.
  await ((await getUser())?.profile ? limit("unggah-logo", 30) : limit("unggah-tamu", 10));
  await ensureUser();
  const { id, width, height } = await saveImage((await form(req)).get("file"), 5);
  return { id, width, height };
});
