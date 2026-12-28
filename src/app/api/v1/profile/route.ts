import { register, updateProfile } from "@/lib/account";
import { body, password, profile, route } from "@/lib/http";
import { getUser } from "@/lib/session";

export const PUT = route(async (req: Request) => {
  const b = await body(req);
  const p = profile(b);
  const user = await getUser();
  await (user?.profile ? updateProfile(user.id, p) : register(p, password(b.password)));
  return p;
});
