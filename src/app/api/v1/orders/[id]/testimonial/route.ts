import { body, route } from "@/lib/http";
import { requireUser } from "@/lib/session";
import { submitTestimonial } from "@/lib/testimonials";

export const PUT = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => submitTestimonial((await params).id, (await requireUser()).id, await body(req)));
