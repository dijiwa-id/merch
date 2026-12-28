import { StaffPassword } from "@/components/team";
import { Wordmark } from "@/components/ui";

export const metadata = { title: "Aktivasi akun tim", robots: { index: false }, referrer: "no-referrer" as const };
export default async function Activate({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return <main className="grid min-h-dvh place-items-center p-5"><div className="grid w-full max-w-sm justify-items-center gap-6"><Wordmark /><div className="card w-full space-y-5 p-7"><h1 className="font-serif text-3xl font-semibold">Buat kata sandi</h1><StaffPassword token={String((await searchParams).token || "-")} /></div></div></main>;
}
