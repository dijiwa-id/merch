import { resetToken } from "@/lib/account";
import { origin, route } from "@/lib/http";
import { requireAdmin } from "@/lib/session";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  return { url: `${origin(req)}/login/reset?token=${await resetToken((await params).id)}` };
});
