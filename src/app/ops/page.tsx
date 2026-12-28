import { redirect } from "next/navigation";
import { homeOf } from "@/lib/roles";
import { staffPage } from "@/lib/session";

export default async function OpsHome() {
  redirect(homeOf(await staffPage()));
}
