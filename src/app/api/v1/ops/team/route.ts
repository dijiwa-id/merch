import { body, origin, route } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { addStaff, record } from "@/lib/staff";

export const POST = route(async (req: Request) => {
  const me = await requirePerm("team"), { id, token, name, role } = await addStaff(await body(req));
  await record(me, "Menambah anggota tim", `${name}, ${role}`);
  return { url: `${origin(req)}/ops/activate?token=${token}`, name, id };
});
