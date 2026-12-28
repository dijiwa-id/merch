import { body, route, text } from "@/lib/http";
import { opsLogin } from "@/lib/session";

export const POST = route(async (req: Request) => opsLogin(text((await body(req)).password, 200, "Kata sandi")));
