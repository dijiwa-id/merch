import { body, route } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { comment } from "@/lib/tasks";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await comment(await requirePerm("tasks"), (await params).id, (await body(req)).text);
});
