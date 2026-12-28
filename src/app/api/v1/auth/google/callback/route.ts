import { GoogleFail, finishGoogle } from "@/lib/google";
import { HttpError, origin } from "@/lib/http";
import { getStaff, getUser } from "@/lib/session";

const go = (to: string) => new Response(null, { status: 303, headers: { Location: to, "Cache-Control": "no-store" } });
export const GET = async (req: Request) => {
  if (await getStaff()) return go("/ops");
  try { return go(await finishGoogle(origin(req), new URL(req.url).searchParams)); } catch (e) {
    if (!(e instanceof GoogleFail || e instanceof HttpError)) throw e;
    return go(`${(await getUser())?.profile ? "/account" : "/login"}?gagal=${e instanceof GoogleFail ? e.reason : "gagal"}`);
  }
};
