import { CATEGORIES } from "@/lib/accounts";
import { createBill } from "@/lib/bills";
import { body, route } from "@/lib/http";
import { rupiah } from "@/lib/types";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";

export const POST = route(async (req: Request) => {
  const me = await requirePerm("finance:edit");
  const b = await body(req), out = await createBill(b);
  await record(me, "Mencatat transaksi", `${CATEGORIES[b.category as keyof typeof CATEGORIES]?.label ?? ""} ${b.vendor ?? ""} ${rupiah(Number(b.amount) || 0)}`.trim());
  return out;
});
