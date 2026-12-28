import { LIBRARY, suited } from "@/lib/concepts";
import { HttpError, body, brief, oneOf, route, text } from "@/lib/http";
import { catalog, createOrder } from "@/lib/orders";
import { adapt } from "@/lib/preflight";
import { getUser } from "@/lib/session";
import { MOODS, type Design } from "@/lib/types";

export const POST = route(async (req: Request) => {
  const b = await body(req);
  const base = brief(b);
  const mood = oneOf(b.mood, MOODS, "Mood");
  const main = text(b.main, 28, "Teks utama", 1);
  const sub = text(b.sub ?? "", 32, "Subteks");
  const { skus } = await catalog();
  if (!Array.isArray(b.skus) || b.skus.length < 1 || b.skus.length > 3 || new Set(b.skus).size !== b.skus.length) throw new HttpError(400, "Pilih 1 sampai 3 produk.");
  const { name: _n, rationale: _r, ...concept } = LIBRARY[mood][0];
  const items = b.skus.map((code: unknown) => {
    const sku = skus.find((s) => s.code === code);
    if (!sku) throw new HttpError(400, "Produk tidak ditemukan.");
    const technique = sku.techniques[0]!.code;
    const design: Design = { ...concept, main, sub, mood, qr: "", logo: null };
    return { sku, technique, size: sku.sizes[0]!.label, design: adapt({ ...design, layout: suited(design.layout, sku.model) }, sku.print_area_spec, technique, sku.surface) };
  });
  const user = await getUser();
  if (!user?.profile || (base.segment === "CORPORATE" && !user.profile.company)) throw new HttpError(400, "Lengkapi data diri di langkah pertama, atau masuk ke akun Anda.");
  return { id: await createOrder(user.id, { ...base, packaging: text(b.packaging, 32, "Kemasan", 1), items }) };
});
