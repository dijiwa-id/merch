import { login } from "@/lib/account";
import { body, email, password, route } from "@/lib/http";

export const POST = route(async (req: Request) => {
  const b = await body(req);
  await login(email(b.email), password(b.password));
});
