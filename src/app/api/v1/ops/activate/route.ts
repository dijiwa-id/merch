import { body, password, route, text } from "@/lib/http";
import { activate } from "@/lib/staff";

/** Tanpa sesi: token sekali pakai di tautan undangan menjadi buktinya. */
export const POST = route(async (req: Request) => { const b = await body(req); await activate(text(b.token, 100, "Tautan"), password(b.password)); });
