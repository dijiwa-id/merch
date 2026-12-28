import { body, route } from "@/lib/http";
import { limit, requireUser } from "@/lib/session";
import { mapPoint } from "@/lib/shipping";

export const POST = route(async (req: Request) => {
  await requireUser();
  await limit("peta", 60);
  return mapPoint((await body(req)).value);
});
