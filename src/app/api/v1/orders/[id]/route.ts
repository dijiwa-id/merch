import { body, route } from "@/lib/http";
import { patchOrder } from "@/lib/orders";
import { requireUser } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };
export const PATCH = route(async (req: Request, { params }: Ctx) => patchOrder((await params).id, (await requireUser()).id, await body(req)));
