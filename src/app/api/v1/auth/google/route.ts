import { GoogleFail, startGoogle } from "@/lib/google";
import { nextPath, origin } from "@/lib/http";
import { getStaff } from "@/lib/session";

const go = (to: string) => new Response(null, { status: 303, headers: { Location: to, "Cache-Control": "no-store" } });
export const GET = async (req: Request) => {
  if (await getStaff()) return go("/ops");
  const next = nextPath(new URL(req.url).searchParams.get("next"));
  try { return go(await startGoogle(origin(req), next)); } catch (e) { if (e instanceof GoogleFail) return go(`/login?gagal=${e.reason}`); throw e; }
};
