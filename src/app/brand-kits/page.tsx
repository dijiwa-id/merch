import { DeleteKit, KitForm } from "@/components/actions";
import { Shell } from "@/components/ui";
import { query } from "@/lib/db";
import { getUser } from "@/lib/session";

export const metadata = { title: "Brand kit" };
export default async function BrandKits() {
  const user = await getUser();
  const kits = user ? await query<{ id: string; name: string; logo_id: string | null; ink: string; accent: string; font: string }>("SELECT * FROM brand_kits WHERE user_id=$1 ORDER BY created_at DESC", [user.id]) : [];
  return (
    <Shell user={user} title="Brand kit" meta="Simpan logo, warna, dan huruf sekali. Terapkan di Studio dengan satu klik.">
      <div className="grid items-start gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
        <KitForm />
        {kits.length === 0 ? <p className="card p-8 text-sm text-ink-muted">Belum ada brand kit tersimpan.</p> : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {kits.map((k) => (
              <li key={k.id} className="card !rounded-3xl p-5">
                <div className="grid h-32 place-items-center rounded-2xl bg-sand-100 p-3">{k.logo_id ? <img src={`/api/v1/files/${k.logo_id}`} alt={`Logo ${k.name}`} className="max-h-24 max-w-full object-contain" /> : <span className="text-3xl font-semibold" style={{ fontFamily: `var(--f-${k.font})` }}>{k.name}</span>}</div>
                <div className="mt-4 flex items-center justify-between gap-3"><h2 className="font-semibold">{k.name}</h2><span className="flex gap-1.5">{[k.ink, k.accent].map((c, i) => <span key={i} title={c} className="size-6 rounded-lg border border-black/10" style={{ background: c }} />)}</span></div>
                <div className="mt-3"><DeleteKit id={k.id} name={k.name} /></div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Shell>
  );
}
