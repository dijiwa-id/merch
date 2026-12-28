import { query } from "@/lib/db";
import { HttpError, body, int, oneOf, route, text } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";

export const PATCH = route(async (req: Request) => {
  const me = await requirePerm("settings");
  const b = await body(req);
  const rows = oneOf(b.kind, ["machine", "packaging"], "Jenis") === "machine"
    ? await query("UPDATE machines SET daily_capacity=$2 WHERE technique=$1 RETURNING 1", [text(b.id, 40, "Mesin", 1), int(b.value, 1, 100_000, "Kapasitas")])
    : await query("UPDATE packagings SET hpp=$2 WHERE code=$1 RETURNING 1", [text(b.id, 32, "Kemasan", 1), int(b.value, 0, 10_000_000, "HPP")]);
  if (!rows.length) throw new HttpError(404, "Data tidak ditemukan.");
  await record(me, b.kind === "machine" ? "Mengubah kapasitas mesin" : "Mengubah harga kemasan", `${b.id}: ${b.value}`);
});
