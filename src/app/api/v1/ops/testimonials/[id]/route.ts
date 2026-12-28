import { body, route } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";
import { setTestimonial } from "@/lib/testimonials";

export const PATCH = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requirePerm("content");
  const { status } = await body(req);
  await setTestimonial((await params).id, status);
  await record(me, status === "PUBLISHED" ? "Menampilkan testimoni" : "Menyembunyikan testimoni");
});
