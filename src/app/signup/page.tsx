import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/Profile";
import { Wordmark } from "@/components/ui";
import { nextPath } from "@/lib/http";
import { customerOnly, getUser } from "@/lib/session";

export const metadata = { title: "Daftar" };
export default async function Signup({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = nextPath((await searchParams).next ?? "/onboarding");
  await customerOnly();
  if ((await getUser())?.profile) redirect(next);
  return (
    <main className="grid min-h-dvh place-items-center p-5"><div className="grid w-full max-w-xl justify-items-center gap-6"><Wordmark />
      <div className="card w-full space-y-5 p-7">
        <div><h1 className="font-serif text-3xl font-semibold">Daftar</h1><p className="mt-1 text-sm text-ink-muted">Satu akun untuk desain, pembayaran, dan status pesanan Anda.</p></div>
        <ProfileForm value={null} next={next} />
        <p className="text-sm text-ink-muted">Sudah punya akun? <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-amber underline underline-offset-4">Masuk</Link></p>
      </div></div></main>
  );
}
