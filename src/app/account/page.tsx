import { AuthForm, Logout } from "@/components/actions";
import { GoogleButton } from "@/components/Google";
import { ProfileForm } from "@/components/Profile";
import { Notice, Shell } from "@/components/ui";
import { failText, googleOn } from "@/lib/google";
import { userPage } from "@/lib/session";

export const metadata = { title: "Profil saya" };
export default async function Account({ searchParams }: { searchParams: Promise<{ gagal?: string }> }) {
  const { profile, verified, has_password } = await userPage("/account"), error = failText((await searchParams).gagal);
  return (
    <Shell title="Profil saya" meta="Dipakai untuk mengisi kontak, pengiriman, dan invoice pesanan berikutnya. Pesanan yang sudah dikunci tidak berubah.">
      <div className="max-w-3xl space-y-5">
        {error && <Notice>{error}</Notice>}
        {profile && (verified ? <Notice tone="ok">Email terverifikasi lewat Google.</Notice> : googleOn() && <section className="card space-y-4 p-5 sm:p-8"><h2 className="font-serif text-2xl font-semibold">Verifikasi email</h2><p className="text-sm text-ink-muted">Email Anda belum terverifikasi. Pilih akun Gmail Anda; email akun ini akan mengikuti akun Google yang dipilih.</p><div className="max-w-sm"><GoogleButton next="/account">Verifikasi dengan Google</GoogleButton></div></section>)}
        <ProfileForm value={profile} verified={verified} />
        {profile && <section className="card space-y-4 p-5 sm:p-8"><h2 className="font-serif text-2xl font-semibold">Keamanan</h2>{has_password && <div className="border-b border-sand-200 pb-4"><AuthForm mode="change" /></div>}<Logout /></section>}
      </div>
    </Shell>
  );
}
