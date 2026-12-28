import { StaffPassword } from "@/components/team";
import { Notice, Shell } from "@/components/ui";
import { PERMS, can, type Perm } from "@/lib/roles";
import { staffPage } from "@/lib/session";

export const metadata = { title: "Akun saya" };
export default async function StaffAccount({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const me = await staffPage(), denied = !!(await searchParams).denied;
  return (
    <Shell title={me.name} staff={me} meta={`Peran ${me.role}.`}>
      {denied && <div className="mb-5"><Notice tone="warn">Peran Anda tidak punya akses ke halaman itu. Minta CEO membukanya kalau memang diperlukan.</Notice></div>}
      <div className="grid items-start gap-5 *:min-w-0 xl:grid-cols-2">
        <section className="card p-5 sm:p-7"><h2 className="font-serif text-2xl font-semibold">Hak akses saya</h2><ul className="mt-3 divide-y divide-sand-200 text-sm">{Object.entries(PERMS).filter(([p]) => can(me, p as Perm)).map(([p, [, label, note]]) => <li key={p} className="py-2.5 font-semibold">{label}<span className="block text-xs font-normal text-ink-soft">{note}</span></li>)}{can(me, "team") && <li className="py-2.5 font-semibold">Tim & peran</li>}</ul></section>
        <section className="card p-5 sm:p-7"><h2 className="mb-4 font-serif text-2xl font-semibold">Kata sandi</h2>{me.id ? <StaffPassword /> : <p className="text-sm text-ink-muted">Anda masuk dengan kata sandi dari berkas .env server. Pakai akun pribadi supaya pekerjaan Anda tercatat atas nama Anda.</p>}</section>
      </div>
    </Shell>
  );
}
