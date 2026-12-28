import { DocPage } from "@/components/Legal";
import Link from "@/components/Link";
import { getContent } from "@/lib/cms";
import { wantsDraft } from "@/lib/session";

export const generateMetadata = async () => ({ title: (await getContent()).guide.title });
export default async function OrderGuide({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const draft = await wantsDraft(searchParams), { guide } = await getContent(draft);
  return (
    <DocPage title={guide.title} intro={guide.intro} draft={draft ? "/ops/content/guide" : undefined} print="Unduh PDF">
      <ol>
        {guide.steps.map((s, i) => (
          <li key={i} className="grid break-inside-avoid gap-x-10 gap-y-5 border-b border-sand-200 py-9 first:pt-0 md:grid-cols-[3rem_minmax(0,1fr)_minmax(0,1.1fr)]">
            <span className="font-serif text-5xl font-semibold lining-nums leading-none text-amber">{i + 1}</span>
            <div><h2 className="font-serif text-3xl font-semibold leading-tight">{s.title}</h2><p className="mt-3 leading-relaxed text-ink-muted">{s.text}</p></div>
            <dl className="grid content-start gap-5 text-sm leading-relaxed sm:grid-cols-2"><div><dt className="font-semibold">Anda</dt><dd className="mt-1 text-ink-muted">{s.you}</dd></div><div><dt className="font-semibold">Kami</dt><dd className="mt-1 text-ink-muted">{s.us}</dd></div></dl>
          </li>
        ))}
      </ol>
      {guide.faq.length > 0 && <section className="mt-16 grid gap-8 md:grid-cols-[1fr_2fr]">
        <h2 className="font-serif text-4xl font-semibold leading-none">Yang sering ditanyakan</h2>
        <dl className="divide-y divide-sand-200 border-y border-sand-200">{guide.faq.map((f, i) => <div key={i} className="break-inside-avoid py-5"><dt className="font-semibold">{f.title}</dt><dd className="mt-2 leading-relaxed text-ink-muted">{f.text}</dd></div>)}</dl>
      </section>}
      <div className="mt-14 flex flex-wrap gap-3 print:hidden"><Link href="/onboarding" className="btn !px-7">Mulai pesan</Link><Link href="/terms" className="btn-line !px-7">Baca Syarat & Ketentuan</Link></div>
    </DocPage>
  );
}
