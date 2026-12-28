import { saveImage } from "@/lib/files";
import { form, route } from "@/lib/http";
import { notify } from "@/lib/notify";
import { opsAdvance, orderNumber } from "@/lib/orders";
import { requirePerm } from "@/lib/session";
import { stepPerm } from "@/lib/roles";
import { record } from "@/lib/staff";
import { STATUS_LABEL } from "@/lib/types";

export const PATCH = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  // Hak diperiksa sebelum berkas dibaca; tahap yang diminta sendiri dicocokkan lagi di bawah.
  await requirePerm("production", "qc");
  const f = await form(req);
  const me = await requirePerm(stepPerm(f.get("to")));
  const photo = f.get("photo");
  const fileId = photo instanceof File && photo.size ? (await saveImage(photo, 10)).id : null;
  const status = await opsAdvance(id, { to: f.get("to"), note: f.get("note") ?? "", tracking: f.get("tracking"), fileId, by: `${me.name}, ${me.role}` });
  await record(me, `Memindahkan pesanan ke ${STATUS_LABEL[status]}`, await orderNumber(id));
  notify(id, status);
  return { status };
});
