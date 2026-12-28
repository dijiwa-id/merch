import { query } from "@/lib/db";
import { updateBill } from "@/lib/bills";
import { body, route } from "@/lib/http";
import { rupiah } from "@/lib/types";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";

const billName = async (id: string) => { const [b] = await query<{ vendor: string; amount: number }>("SELECT vendor, amount FROM bills WHERE id=$1", [id]); return b && `${b.vendor} ${rupiah(b.amount)}`.trim(); };
export const PATCH = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requirePerm("finance:edit");
  const { id } = await params, b = await body(req);
  await updateBill(id, b);
  await record(me, b.action === "void" ? "Membatalkan transaksi" : "Membayar tagihan vendor", await billName(id));
});
