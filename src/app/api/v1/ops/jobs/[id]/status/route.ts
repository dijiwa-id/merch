import { saveImage } from "@/lib/files";
import { route } from "@/lib/http";
import { notify } from "@/lib/notify";
import { opsAdvance } from "@/lib/orders";
import { requireOps } from "@/lib/session";

export const PATCH = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireOps();
  const { id } = await params;
  const f = await req.formData();
  const photo = f.get("photo");
  const fileId = photo instanceof File && photo.size ? (await saveImage(photo, 10)).id : null;
  const status = await opsAdvance(id, { to: f.get("to"), note: f.get("note") ?? "", tracking: f.get("tracking"), fileId });
  notify(id, status);
  return { status };
});
