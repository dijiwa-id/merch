import { body, route } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { record, setShared } from "@/lib/staff";

export const PUT = route(async (req: Request) => {
  const me = await requirePerm("team"), on = (await body(req)).on === true;
  await setShared(on);
  await record(me, on ? "Menyalakan kata sandi bersama" : "Mematikan kata sandi bersama");
});
