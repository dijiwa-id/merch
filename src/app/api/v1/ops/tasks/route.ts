import { body, route } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";
import { addTask } from "@/lib/tasks";

export const POST = route(async (req: Request) => {
  const me = await requirePerm("tasks"), { id, title } = await addTask(me, await body(req));
  await record(me, "Membuat tugas", title);
  return { id };
});
