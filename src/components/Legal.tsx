import { PrintButton } from "@/components/actions";
import type { Content } from "@/lib/content";
import { FEE_TABLE, type Fees, type Legal } from "@/lib/legal";
import { DraftBar, SiteFooter, SiteHeader } from "./Site";

/** Kerangka halaman dokumen publik; saat dicetak hanya logo dan isinya yang ikut. */
export function DocPage({ title, intro, meta, print, aside, draft, children }: { /** Alamat editor, saat yang tampil adalah draf. */ draft?: string; title: string; intro: string; meta?: React.ReactNode; print: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="bg-white">
      {draft && <DraftBar back={draft} />}
      <div className="print:hidden"><SiteHeader /></div>
      <img src="/logo.svg" alt="" width={182} height={40} className="mb-8 hidden h-9 w-auto print:block" />
      <main className="mx-auto max-w-6xl px-5 pb-24 pt-10 sm:px-8 sm:pt-16 print:p-0">
        <header className="flex flex-wrap items-end justify-between gap-6 border-b border-ink pb-8">
          <div className="max-w-2xl"><h1 className="font-serif text-5xl font-semibold leading-none text-balance sm:text-6xl">{title}</h1><p className="mt-5 leading-relaxed text-ink-muted">{intro}</p>{meta && <p className="mt-4 text-sm text-ink-muted">{meta}</p>}</div>
          <PrintButton>{print}</PrintButton>
        </header>
        <div className={aside ? "mt-10 grid gap-10 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-16 print:block" : "mt-10"}>{aside}<div>{children}</div></div>
      </main>
      <div className="print:hidden"><SiteFooter /></div>
    </div>
  );
}

const anchor = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function FeeRows({ fees }: { fees: Fees }) {
  const rows: [string, string][] = [["Sebelum DP dibayar", "Tanpa biaya"], ["DP diterima, status Slot terkunci", `${fees.DP_PAID}%`], ["Pemeriksaan file dan persiapan bahan", `${fees.PREFLIGHT}%`], ["Produksi dimulai sampai sebelum dikirim", `${fees.PRODUCTION}%`]];
  return (
    <table className="my-5 w-full max-w-2xl break-inside-avoid border-y border-ink text-left">
      <thead><tr className="border-b border-sand-300 text-sm text-ink-muted"><th scope="col" className="py-3 pr-4 font-semibold">Tahap saat dibatalkan</th><th scope="col" className="py-3 text-right font-semibold">Biaya paling banyak</th></tr></thead>
      <tbody className="divide-y divide-sand-200">{rows.map(([k, v]) => <tr key={k}><td className="py-3 pr-4">{k}</td><td className="py-3 text-right font-semibold tabular-nums">{v}</td></tr>)}</tbody>
    </table>
  );
}

/** Baris biasa menjadi paragraf, baris berawalan "- " menjadi daftar. */
function Body({ text, fees }: { text: string; fees: Fees }) {
  const out: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => { if (list.length) out.push(<ul key={out.length} className="list-disc space-y-1.5 pl-5 marker:text-sand-400">{list.map((l, i) => <li key={i}>{l}</li>)}</ul>); list = []; };
  for (const line of text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    if (line.startsWith("- ")) { list.push(line.slice(2)); continue; }
    flush();
    line.split(FEE_TABLE).forEach((part, i) => { if (i) out.push(<FeeRows key={out.length} fees={fees} />); if (part.trim()) out.push(<p key={out.length}>{part.trim()}</p>); });
  }
  flush();
  return <div className="mt-4 space-y-3 leading-relaxed text-ink/85">{out}</div>;
}

export function LegalPage({ doc, company, version, order, draft }: { draft?: string; doc: Legal; company: Content["documents"]; version: string; order?: string }) {
  return (
    <DocPage title={doc.title} intro={doc.intro} draft={draft} print="Unduh PDF" meta={<>{order ? <>Salinan yang disetujui untuk pesanan <strong className="font-mono text-ink">{order}</strong></> : `Berlaku sejak ${doc.effective}`}. Versi <span className="font-mono text-ink">{version}</span></>}
      aside={<nav aria-label="Daftar pasal" className="print:hidden">
        <details className="rounded-2xl bg-sand-100 p-4 lg:hidden"><summary className="font-semibold">Daftar isi</summary><Toc doc={doc} /></details>
        <div className="sticky top-8 max-h-[calc(100dvh-4rem)] overflow-y-auto max-lg:hidden"><p className="text-sm font-semibold">Daftar isi</p><Toc doc={doc} /></div>
      </nav>}>
      <div className="space-y-12">
        {doc.sections.map((s, i) => (
          <section key={i} id={anchor(s.title)} className="scroll-mt-8">
            <h2 className="break-after-avoid font-serif lining-nums text-3xl font-semibold leading-tight">{i + 1}. {s.title}</h2>
            <Body text={s.text} fees={doc.fees} />
          </section>
        ))}
        <section id="kontak" className="break-inside-avoid scroll-mt-8 rounded-3xl bg-sand-100 p-6 sm:p-8">
          <h2 className="font-serif text-3xl font-semibold leading-tight">Kontak dan pengaduan</h2>
          <p className="mt-4 leading-relaxed">{[company.name, company.address, company.npwp && `NPWP ${company.npwp}`].filter(Boolean).join(", ")}</p>
          <p className="mt-1"><a href={`mailto:${company.email}`} className="font-semibold underline underline-offset-4">{company.email}</a>{company.phone && `, ${company.phone}`}</p>
        </section>
      </div>
    </DocPage>
  );
}
const Toc = ({ doc }: { doc: Legal }) => <ol className="mt-3 space-y-2 text-sm text-ink-muted">{doc.sections.map((s, i) => <li key={i}><a href={`#${anchor(s.title)}`} className="block py-0.5 leading-snug hover:text-ink hover:underline">{i + 1}. {s.title}</a></li>)}</ol>;
