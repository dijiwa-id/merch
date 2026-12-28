import { discard, publish } from "@/lib/cms";
import { body, oneOf, route } from "@/lib/http";
import { requireAdmin } from "@/lib/session";

export const POST = route(async (req: Request) => {
  await requireAdmin();
  await (oneOf((await body(req)).action, ["publish", "discard"], "Tindakan") === "publish" ? publish() : discard());
});
