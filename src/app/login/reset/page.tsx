import { AuthForm } from "@/components/actions";
import { Wordmark } from "@/components/ui";

export const metadata = { title: "Atur ulang kata sandi", robots: { index: false } };
export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return <main className="grid min-h-dvh place-items-center p-5"><div className="grid w-full max-w-sm justify-items-center gap-6"><Wordmark /><div className="card w-full space-y-5 p-7"><h1 className="font-serif text-3xl font-semibold">Kata sandi baru</h1><AuthForm mode="reset" token={String((await searchParams).token ?? "-")} /></div></div></main>;
}
