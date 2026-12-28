import { AuthForm, Logout } from "@/components/actions";
import { ProfileForm } from "@/components/Profile";
import { Shell } from "@/components/ui";
import { userPage } from "@/lib/session";

export const metadata = { title: "Profil saya" };
export default async function Account() {
  const { profile } = await userPage("/account");
  return (
    <Shell title="Profil saya" meta="Dipakai untuk mengisi kontak, pengiriman, dan invoice pesanan berikutnya. Pesanan yang sudah dikunci tidak berubah.">
      <div className="max-w-3xl space-y-5">
        <ProfileForm value={profile} />
        {profile && <section className="card space-y-4 p-5 sm:p-8"><h2 className="font-serif text-2xl font-semibold">Keamanan</h2><AuthForm mode="change" /><div className="border-t border-sand-200 pt-4"><Logout /></div></section>}
      </div>
    </Shell>
  );
}
