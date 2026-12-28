import { body, route } from "@/lib/http";
import { requireAdmin } from "@/lib/session";
import { setTestimonial } from "@/lib/testimonials";

export const PATCH = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  await setTestimonial((await params).id, (await body(req)).status);
});
