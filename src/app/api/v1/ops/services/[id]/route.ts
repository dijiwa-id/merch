import { body, route } from "@/lib/http";
import { resetService, saveService } from "@/lib/services";
import { confirmAdmin } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };
export const PUT = route(async (req: Request, { params }: Ctx) => {
  const b = await body(req);
  await confirmAdmin(b.password);
  return saveService((await params).id, b);
});
export const DELETE = route(async (req: Request, { params }: Ctx) => {
  await confirmAdmin((await body(req)).password);
  await resetService((await params).id);
});
