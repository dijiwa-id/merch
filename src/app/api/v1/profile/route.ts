import { register, updateProfile } from "@/lib/account";
import { getContent, termsVersion } from "@/lib/cms";
import { HttpError, body, password, profile, route } from "@/lib/http";
import { getUser } from "@/lib/session";

export const PUT = route(async (req: Request) => {
  const b = await body(req);
  const p = profile(b);
  const user = await getUser();
  if (user?.profile) await updateProfile(user.id, p);
  else {
    if (b.terms !== "yes") throw new HttpError(400, "Setujui Syarat & Ketentuan dulu.");
    await register(p, password(b.password), termsVersion(await getContent()));
  }
  return p;
});
