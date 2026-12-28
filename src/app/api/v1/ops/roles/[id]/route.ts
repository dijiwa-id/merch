import { body, route } from "@/lib/http";
import { cleanPerms } from "@/lib/roles";
import { requirePerm } from "@/lib/session";
import { deleteRole, record, saveRole } from "@/lib/staff";

type Ctx = { params: Promise<{ id: string }> };
export const PUT = route(async (req: Request, { params }: Ctx) => {
  const me = await requirePerm("team"), b = await body(req), { name } = await saveRole((await params).id, b);
  await record(me, "Mengubah hak akses peran", `${name}: ${cleanPerms(b.permissions).join(", ")}`);
});
export const DELETE = route(async (_: Request, { params }: Ctx) => {
  const me = await requirePerm("team");
  await record(me, "Menghapus peran", await deleteRole((await params).id));
});
