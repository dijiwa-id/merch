import { body, email, route, text } from "@/lib/http";
import { opsLogin } from "@/lib/session";
import { staffLogin } from "@/lib/staff";

/** Dengan email: akun anggota tim. Tanpa email: kata sandi pemilik atau kata sandi bersama dari .env. */
export const POST = route(async (req: Request) => {
  const b = await body(req), password = text(b.password, 200, "Kata sandi");
  await (b.email ? staffLogin(email(b.email), password) : opsLogin(password));
});
