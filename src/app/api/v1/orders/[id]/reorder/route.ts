import { route } from "@/lib/http";
import { reorder } from "@/lib/orders";
import { requireUser } from "@/lib/session";

export const POST = route(async (_: Request, { params }: { params: Promise<{ id: string }> }) => ({ id: await reorder((await params).id, (await requireUser()).id) }));
