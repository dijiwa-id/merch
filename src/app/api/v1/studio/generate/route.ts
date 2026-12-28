import { aiEnabled, propose } from "@/lib/creative";
import { query } from "@/lib/db";
import { HttpError, body, oneOf, route, uuid } from "@/lib/http";
import { getOrder } from "@/lib/orders";
import { requireUser } from "@/lib/session";
import { MOODS, isEditable } from "@/lib/types";

export const POST = route(async (req: Request) => {
  const user = await requireUser();
  const b = await body(req);
  const order = await getOrder(uuid(b.orderId));
  const item = order.items.find((i) => i.id === b.itemId);
  if (order.user_id !== user.id || !item) throw new HttpError(404, "Pesanan tidak ditemukan.");
  if (!isEditable(order.status)) throw new HttpError(409, "Desain sudah terkunci.");
  item.design.mood = oneOf(b.mood, MOODS, "Mood");
  // Kredit dipotong sebelum memanggil agen supaya klik ganda tidak lolos, lalu dikembalikan bila agen tidak terpakai.
  if (aiEnabled() && !(await query("UPDATE users SET credits=credits-1 WHERE id=$1 AND credits>0 RETURNING credits", [user.id])).length)
    throw new HttpError(402, "Kredit AI habis. Anda tetap bisa mengubah teks, warna, motif, dan tata letak secara manual.");
  const out = await propose(item, order.segment);
  if (aiEnabled() && out.source === "library") await query("UPDATE users SET credits=credits+1 WHERE id=$1", [user.id]);
  const [u] = await query<{ credits: number }>("SELECT credits FROM users WHERE id=$1", [user.id]);
  return { ...out, credits: u!.credits };
});
