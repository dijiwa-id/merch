import { resetToken } from "@/lib/account";
import { route } from "@/lib/http";
import { requireAdmin } from "@/lib/session";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  return { url: `${new URL(req.url).origin}/login/reset?token=${await resetToken((await params).id)}` };
});
