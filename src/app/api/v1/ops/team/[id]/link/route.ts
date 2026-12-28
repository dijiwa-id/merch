import { origin, route } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { invite, record } from "@/lib/staff";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requirePerm("team"), { token, name } = await invite((await params).id);
  await record(me, "Membuat tautan kata sandi anggota", name);
  return { url: `${origin(req)}/ops/activate?token=${token}`, name };
});
