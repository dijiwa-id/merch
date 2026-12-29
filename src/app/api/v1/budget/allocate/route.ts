import { body, brief, route } from "@/lib/http";
import { catalog, publicSku } from "@/lib/orders";
import { allocate, type Tier } from "@/lib/pricing";
import { limit } from "@/lib/session";

export const POST = route(async (req: Request) => {
  // Satu hitungan menahan server puluhan milidetik; batas ini jauh di atas pemakaian slider yang wajar.
  await limit("paket", 600);
  const b = brief(await body(req));
  const { skus, packagings, capacity, tax } = await catalog();
  const { tiers, featured, hint } = allocate(b, skus, packagings, capacity, undefined, tax);
  // HPP dan margin berhenti di sini; browser hanya menerima harga jual.
  const view = (t: Tier) => ({
    tier: t.tier, perUnit: t.perUnit, total: t.total, ppn: t.ppn, earliest: t.earliest,
    packaging: { code: t.packaging.code, name: t.packaging.name },
    items: t.lines.map((l) => ({ sku: publicSku(l.sku), technique: l.technique, size: l.size })),
  });
  return { hint, segment: b.segment, tiers: tiers.map(view), featured: featured && view(featured) };
});
