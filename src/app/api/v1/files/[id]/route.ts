import { getFile } from "@/lib/files";
import { route, uuid } from "@/lib/http";

export const GET = route(async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { mime, data } = await getFile(uuid((await params).id));
  return new Response(new Uint8Array(data), { headers: { "Content-Type": mime, "Cache-Control": "private, max-age=31536000, immutable" } });
});
