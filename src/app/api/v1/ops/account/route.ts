import { body, password, route } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { changeStaffPassword } from "@/lib/staff";
import { ALL } from "@/lib/roles";

export const PUT = route(async (req: Request) => { const me = await requirePerm(...ALL), b = await body(req); await changeStaffPassword(me, password(b.current), password(b.password)); });
