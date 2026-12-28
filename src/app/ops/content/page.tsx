import Link from "@/components/Link";
import { PublishBar } from "@/components/admin";
import { Shell } from "@/components/ui";
import { contentRows } from "@/lib/cms";
import { SECTIONS, type SectionId } from "@/lib/content";
import { staffPage } from "@/lib/session";
import { tanggal } from "@/lib/types";

export const metadata = { title: "Konten situs" };
export default async function ContentPage() {
  const me = await staffPage("content");
  const rows = await contentRows();
  return (
    <Shell title="Konten situs" staff={me} meta="Ubah bagian mana pun, periksa di pratinjau, lalu terbitkan sekaligus.">
      <PublishBar pending={rows.filter((r) => r.draft).length} />
      <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{(Object.keys(SECTIONS) as SectionId[]).map((id) => {
        const r = rows.find((x) => x.section === id);
        return (
          <li key={id}><Link href={`/ops/content/${id}`} className="card flex h-full flex-col justify-between gap-5 p-5 transition-colors hover:border-ink-soft">
            <span><span className="block font-serif text-2xl font-semibold">{SECTIONS[id].title}</span><span className="mt-1 block text-sm text-ink-muted">{SECTIONS[id].about}</span></span>
            <span className={`text-xs font-semibold ${r?.draft ? "text-amber" : "text-ink-soft"}`}>{r?.draft ? "Draf belum terbit" : r?.live ? `Terbit ${tanggal(new Date(r.updated_at).toISOString())}` : "Isi bawaan"}</span>
          </Link></li>
        );
      })}</ul>
    </Shell>
  );
}
