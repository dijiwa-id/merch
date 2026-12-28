import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { GoogleButton } from "@/components/Google";
import { ProfileForm } from "@/components/Profile";
import { Wordmark } from "@/components/ui";
import { googleOn } from "@/lib/google";
import { nextPath } from "@/lib/http";
import { customerOnly, getUser } from "@/lib/session";

export const metadata = { title: "Daftar" };
export default async function Signup({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = nextPath((await searchParams).next ?? "/onboarding");
  await customerOnly();
  const user = await getUser(), google = user?.google ?? null;
  if (user?.profile) redirect(next);
  return (
    <main className="grid min-h-dvh place-items-center p-5"><div className="grid w-full max-w-xl justify-items-center gap-6"><Wordmark />
      <div className="card w-full space-y-5 p-7">
        <div><h1 className="font-serif text-3xl font-semibold">{google ? "Satu langkah lagi" : "Daftar"}</h1><p className="mt-1 text-sm text-ink-muted">{google ? "Email Anda sudah terverifikasi lewat Google. Lengkapi nomor WhatsApp untuk kabar pesanan." : "Satu akun untuk desain, pembayaran, dan status pesanan Anda."}</p></div>
        {googleOn() && !google ? <GoogleButton next={next}>Daftar dengan Google</GoogleButton> : <ProfileForm value={null} next={next} google={google} />}
        {google && <GoogleButton next={next}>Ganti akun Google</GoogleButton>}
        <p className="text-sm text-ink-muted">Sudah punya akun? <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-amber underline underline-offset-4">Masuk</Link></p>
      </div></div></main>
  );
}
