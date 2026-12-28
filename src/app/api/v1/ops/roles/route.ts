import { body, route } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { record, saveRole } from "@/lib/staff";

export const POST = route(async (req: Request) => {
  const me = await requirePerm("team"), role = await saveRole(null, await body(req));
  await record(me, "Membuat peran", role.name);
  return { id: role.id };
});
