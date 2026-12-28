import { IMAGE_MODELS, type ImageModel } from "@/lib/credits";
import { HttpError, body, oneOf, route, text, uuid } from "@/lib/http";
import { imagine } from "@/lib/imagine";
import { getOrder } from "@/lib/orders";
import { requireUser } from "@/lib/session";
import { isEditable } from "@/lib/types";

export const POST = route(async (req: Request) => {
  const user = await requireUser();
  const b = await body(req);
  const model = oneOf(b.model, Object.keys(IMAGE_MODELS) as ImageModel[], "Model");
  const prompt = text(b.prompt, 300, "Deskripsi", 5);
  const order = await getOrder(uuid(b.orderId));
  const item = order.items.find((i) => i.id === b.itemId);
  if (order.user_id !== user.id || !item) throw new HttpError(404, "Pesanan tidak ditemukan.");
  if (!isEditable(order.status)) throw new HttpError(409, "Desain sudah terkunci.");
  return imagine(user.id, item, model, IMAGE_MODELS[model].credits, prompt);
});
