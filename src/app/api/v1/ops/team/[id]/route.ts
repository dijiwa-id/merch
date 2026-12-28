import { body, route } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { record, updateStaff } from "@/lib/staff";

export const PATCH = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requirePerm("team"), b = await body(req), { name, role } = await updateStaff(me, (await params).id, b);
  if (role) await record(me, "Mengganti peran anggota", `${name} menjadi ${role}`);
  if (typeof b.active === "boolean") await record(me, b.active ? "Mengaktifkan anggota" : "Menonaktifkan anggota", name);
});
