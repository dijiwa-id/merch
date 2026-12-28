import { query } from "@/lib/db";
import { resetToken } from "@/lib/account";
import { origin, route } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requirePerm("customers:edit");
  const { id } = await params, url = `${origin(req)}/login/reset?token=${await resetToken(id)}`;
  await record(me, "Membuat tautan atur ulang klien", (await query<{ name: string }>("SELECT name FROM users WHERE id=$1", [id]))[0]?.name);
  return { url };
});
