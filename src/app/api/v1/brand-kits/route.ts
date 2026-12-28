import { randomUUID } from "node:crypto";
import { query } from "@/lib/db";
import { HttpError, body, hex, oneOf, route, text, uuid } from "@/lib/http";
import { ensureUser, requireUser } from "@/lib/session";
import { FONTS } from "@/lib/types";

export const POST = route(async (req: Request) => {
  const user = await ensureUser();
  const b = await body(req);
  const [{ n }] = (await query<{ n: number }>("SELECT COUNT(*)::int AS n FROM brand_kits WHERE user_id=$1", [user.id])) as [{ n: number }];
  if (n >= 20) throw new HttpError(409, "Maksimal 20 brand kit.");
  const logo = b.logoId ? uuid(b.logoId) : null;
  if (logo && !(await query("SELECT 1 FROM files WHERE id=$1", [logo])).length) throw new HttpError(400, "Logo tidak ditemukan.");
  await query("INSERT INTO brand_kits (id,user_id,name,logo_id,ink,accent,font) VALUES ($1,$2,$3,$4,$5,$6,$7)",
    [randomUUID(), user.id, text(b.name, 60, "Nama", 1), logo, hex(b.ink), hex(b.accent), oneOf(b.font, FONTS, "Huruf")]);
});
export const DELETE = route(async (req: Request) => {
  const user = await requireUser();
  await query("DELETE FROM brand_kits WHERE id=$1 AND user_id=$2", [uuid((await body(req)).id), user.id]);
});
