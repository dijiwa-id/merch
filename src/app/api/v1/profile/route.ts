import { register, updateProfile } from "@/lib/account";
import { getContent, termsVersion } from "@/lib/cms";
import { googleOn } from "@/lib/google";
import { HttpError, body, password, profile, route } from "@/lib/http";
import { getUser } from "@/lib/session";

export const PUT = route(async (req: Request) => {
  const user = await getUser(), b: Record<string, any> = { address: user?.profile?.address ?? "", ...(await body(req)) }, google = user?.google ?? null;
  // Email akun Google selalu dari Google, bukan dari isian.
  const p = profile(google ? { ...b, email: google.email } : user?.verified ? { ...b, email: user.profile!.email } : b);
  if (user?.profile) await updateProfile(user.id, p);
  else {
    if (b.terms !== "yes") throw new HttpError(400, "Setujui Syarat & Ketentuan dulu.");
    if (googleOn() && !google) throw new HttpError(403, "Verifikasi akun lewat Google dulu.");
    await register(p, google ? null : password(b.password), termsVersion(await getContent()));
  }
  return p;
});
