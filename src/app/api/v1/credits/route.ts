import { PACKS, type Pack } from "@/lib/credits";
import { body, oneOf, route } from "@/lib/http";
import { buyCredits } from "@/lib/payments";
import { requireUser } from "@/lib/session";

export const POST = route(async (req: Request) => {
  const user = await requireUser();
  return { url: await buyCredits(user, oneOf((await body(req)).pack, Object.keys(PACKS) as Pack[], "Paket"), new URL(req.url).origin) };
});
