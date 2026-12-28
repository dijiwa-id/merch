import { route } from "@/lib/http";
import { testService } from "@/lib/services";
import { requirePerm } from "@/lib/session";

export const POST = route(async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requirePerm("services");
  return testService((await params).id);
});
