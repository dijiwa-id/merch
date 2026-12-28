import { body, brief, route } from "@/lib/http";
import { catalog, publicSku } from "@/lib/orders";
import { allocate } from "@/lib/pricing";

export const POST = route(async (req: Request) => {
  const b = brief(await body(req));
  const { skus, packagings, capacity } = await catalog();
  const { tiers, hint } = allocate(b, skus, packagings, capacity);
  return {
    hint,
    // HPP dan margin berhenti di sini; browser hanya menerima harga jual.
    tiers: tiers.map((t) => ({
      tier: t.tier, perUnit: t.perUnit, total: t.total, earliest: t.earliest,
      packaging: { code: t.packaging.code, name: t.packaging.name },
      items: t.lines.map((l) => ({ sku: publicSku(l.sku), technique: l.technique, size: l.size })),
    })),
  };
});
