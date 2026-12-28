import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/actions";
import { GoogleButton } from "@/components/Google";
import { Notice, Wordmark } from "@/components/ui";
import { getContent } from "@/lib/cms";
import { failText, googleOn } from "@/lib/google";
import { nextPath } from "@/lib/http";
import { customerOnly, getUser } from "@/lib/session";

export const metadata = { title: "Masuk" };
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; gagal?: string }> }) {
  const q = await searchParams, next = nextPath(q.next), error = failText(q.gagal), google = googleOn();
  await customerOnly();
  if ((await getUser())?.profile) redirect(next);
  const { email } = (await getContent()).footer;
  return (
    <main className="grid min-h-dvh place-items-center p-5"><div className="grid w-full max-w-sm justify-items-center gap-6"><Wordmark />
      <div className="card w-full space-y-5 p-7">
        <div><h1 className="font-serif text-3xl font-semibold">Masuk</h1><p className="mt-1 text-sm text-ink-muted">Pantau status pesanan dan lanjutkan desain Anda.</p></div>
        {error && <Notice>{error}</Notice>}
        {google ? <><GoogleButton next={next} />
          <details><summary className="text-sm font-semibold">Akun lama dengan kata sandi</summary><div className="mt-4"><AuthForm mode="login" next={next} /></div></details></> : <AuthForm mode="login" next={next} />}
        <p className="text-sm leading-relaxed text-ink-muted">Belum punya akun? <Link href={`/signup?next=${encodeURIComponent(next)}`} className="font-semibold text-amber underline underline-offset-4">Daftar</Link><br />Lupa kata sandi? Tulis ke <a href={`mailto:${email}`} className="font-semibold underline underline-offset-4">{email}</a>.</p>
      </div></div></main>
  );
}
