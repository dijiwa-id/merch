import { changePassword, resetPassword } from "@/lib/account";
import { body, password, route, text } from "@/lib/http";

export const PUT = route(async (req: Request) => {
  const b = await body(req);
  const next = password(b.password);
  await (b.token ? resetPassword(text(b.token, 200, "Tautan"), next) : changePassword(password(b.current), next));
});
