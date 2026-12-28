import { body, route } from "@/lib/http";
import { resetService, saveService } from "@/lib/services";
import { confirmPassword, record } from "@/lib/staff";

type Ctx = { params: Promise<{ id: string }> };
export const PUT = route(async (req: Request, { params }: Ctx) => {
  const b = await body(req);
  const me = await confirmPassword(b.password, "services"), { id } = await params, out = await saveService(id, b);
  await record(me, "Mengubah kunci layanan", id);
  return out;
});
export const DELETE = route(async (req: Request, { params }: Ctx) => {
  const me = await confirmPassword((await body(req)).password, "services"), { id } = await params;
  await resetService(id);
  await record(me, "Menghapus kunci layanan", id);
});
