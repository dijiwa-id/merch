import { LoginForm } from "@/components/actions";
import { Wordmark } from "@/components/ui";
import { customerOnly } from "@/lib/session";

export const metadata = { title: "Masuk ops", robots: { index: false } };
export default async function OpsLogin() {
  await customerOnly();
  return <main className="grid min-h-dvh place-items-center p-5"><div className="grid justify-items-center gap-6"><Wordmark /><LoginForm /></div></main>;
}
