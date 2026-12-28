import "server-only";
import { notFound, redirect } from "next/navigation";
import { isUuid } from "./http.ts";
import { getOrder, listOrders } from "./orders.ts";
import { syncPayments } from "./payments.ts";
import { getUser } from "./session.ts";
import { isEditable } from "./types.ts";

/** `/studio/canvas` tanpa ID membuka draft terakhir; dengan ID, hanya pemilik sesi yang boleh masuk. */
export async function studioOrder(ids: string[] | undefined, page: "canvas" | "proof") {
  const user = await getUser();
  if (!ids) {
    // Pelanggan kembali ke sini setelah membeli kredit AI.
    if (user) await syncPayments({ userId: user.id });
    const draft = user && (await listOrders({ userId: user.id })).find((o) => isEditable(o.status));
    redirect(draft ? `/studio/${page}/${draft.id}` : "/onboarding");
  }
  if (ids.length !== 1 || !isUuid(ids[0])) notFound();
  if (!user) redirect(`/login?next=/studio/${page}/${ids[0]}`);
  const order = await getOrder(ids[0]!).catch(() => notFound());
  if (order.user_id !== user.id) notFound();
  if (!isEditable(order.status)) redirect(`/orders/${order.id}`);
  return { user, order };
}
