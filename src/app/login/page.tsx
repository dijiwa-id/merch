import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/actions";
import { Wordmark } from "@/components/ui";
import { nextPath } from "@/lib/http";
import { getUser } from "@/lib/session";

export const metadata = { title: "Masuk" };
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = nextPath((await searchParams).next);
  if ((await getUser())?.profile) redirect(next);
  return (
    <main className="grid min-h-dvh place-items-center p-5"><div className="grid w-full max-w-sm justify-items-center gap-6"><Wordmark />
      <div className="card w-full space-y-5 p-7">
        <div><h1 className="font-serif text-3xl font-semibold">Masuk</h1><p className="mt-1 text-sm text-ink-muted">Pantau status pesanan dan lanjutkan desain Anda.</p></div>
        <AuthForm mode="login" next={next} />
        <p className="text-sm leading-relaxed text-ink-muted">Belum punya akun? <Link href="/onboarding" className="font-semibold text-amber underline underline-offset-4">Mulai pesanan</Link>, akun dibuat di langkah pertama.<br />Lupa kata sandi? Tulis ke <a href="mailto:halo@dijiwa.id" className="font-semibold underline underline-offset-4">halo@dijiwa.id</a>.</p>
      </div></div></main>
  );
}
