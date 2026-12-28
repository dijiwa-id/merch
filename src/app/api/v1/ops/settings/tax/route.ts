import { body, route } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";
import { saveTax } from "@/lib/taxes";

export const PUT = route(async (req: Request) => {
  const me = await requirePerm("settings");
  await saveTax(await body(req));
  await record(me, "Mengubah pengaturan pajak");
});
