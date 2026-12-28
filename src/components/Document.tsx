import Link from "@/components/Link";
import { PrintButton } from "@/components/actions";
import type { Content } from "@/lib/content";

/** Lembar A4. Margin halaman nol supaya browser tidak mencetak alamat dan tanggal; jaraknya dari lembar sendiri. */
export function Documents({ back, label, children }: { back: string; label: string; children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-sand-200 px-3 py-5 sm:px-6 sm:py-8 print:min-h-0 print:bg-white print:p-0">
      <style>{"@page{size:A4;margin:0}"}</style>
      <div className="mx-auto mb-5 flex max-w-[210mm] flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={back} className="btn-line">Kembali ke pesanan</Link>
        <div className="flex flex-wrap items-center gap-3"><p className="text-xs text-ink-muted">Pilih “Simpan sebagai PDF” di jendela cetak.</p><PrintButton>{label}</PrintButton></div>
      </div>
      <div className="space-y-6 print:space-y-0">{children}</div>
    </main>
  );
}

/** 296 mm: satu milimeter di bawah A4, supaya pembulatan tidak menghasilkan halaman kosong. */
export function Sheet({ title, number, page, company, children }: { title: string; number: string; page: [number, number]; company: Content["documents"]; children: React.ReactNode }) {
  return (
    <section className="mx-auto flex max-w-[210mm] flex-col bg-white p-5 text-[13px] leading-relaxed shadow-sm sm:min-h-[296mm] sm:p-[14mm] sm:text-[11.5px] sm:leading-normal print:break-after-page print:shadow-none print:last:break-after-auto">
      <header className="flex items-start justify-between gap-6 border-b border-ink pb-5">
        <div><img src="/logo.svg" alt="dijiwa.merch" width={182} height={40} className="h-9 w-auto" /></div>
        <div className="text-right"><h1 className="font-serif text-3xl font-semibold leading-none">{title}</h1><p className="mt-1.5 break-all font-mono">{number}</p></div>
      </header>
      <div className="flex-1 py-6">{children}</div>
      <footer className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 border-t border-sand-300 pt-3 text-[10px] text-ink-muted">
        <p>{[company.name, company.address, company.email, company.phone].filter(Boolean).join("  ·  ")}</p>
        <p className="tabular-nums">Halaman {page[0]} dari {page[1]}</p>
      </footer>
    </section>
  );
}

export const Facts = ({ rows, className = "" }: { rows: [string, React.ReactNode][]; className?: string }) => (
  <dl className={className}>{rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-ink-muted">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>)}</dl>
);
