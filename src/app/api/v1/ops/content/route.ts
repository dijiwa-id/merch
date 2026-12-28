import { discard, publish } from "@/lib/cms";
import { body, oneOf, route } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";

export const POST = route(async (req: Request) => {
  const me = await requirePerm("content");
  const action = oneOf((await body(req)).action, ["publish", "discard"], "Tindakan");
  await (action === "publish" ? publish() : discard());
  await record(me, action === "publish" ? "Menerbitkan konten situs" : "Membuang draf konten");
});
