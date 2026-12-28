import { COLUMNS, type Column } from "@/lib/board";
import { body, route } from "@/lib/http";
import { requirePerm } from "@/lib/session";
import { record } from "@/lib/staff";
import { archiveTask, editTask, moveTask } from "@/lib/tasks";

type Ctx = { params: Promise<{ id: string }> };
export const PUT = route(async (req: Request, { params }: Ctx) => {
  const me = await requirePerm("tasks");
  await record(me, "Mengubah tugas", await editTask((await params).id, await body(req)));
});
export const PATCH = route(async (req: Request, { params }: Ctx) => {
  const me = await requirePerm("tasks"), b = await body(req), title = await moveTask((await params).id, b);
  await record(me, `Memindahkan tugas ke ${COLUMNS[b.status as Column]}`, title);
});
export const DELETE = route(async (_: Request, { params }: Ctx) => {
  const me = await requirePerm("tasks");
  await record(me, "Mengarsipkan tugas", await archiveTask((await params).id));
});
