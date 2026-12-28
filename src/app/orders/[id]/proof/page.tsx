import { notFound } from "next/navigation";
import { Documents, Facts, Sheet } from "@/components/Document";
import { isMono } from "@/lib/artwork";
import { getContent } from "@/lib/cms";
import { STATEMENTS } from "@/lib/content";
import { isUuid } from "@/lib/http";
import { approvalOf, catalog, getOrder, proofsOf } from "@/lib/orders";
import { PASS_SCORE } from "@/lib/preflight";
import { getUser, getStaff } from "@/lib/session";
import { can } from "@/lib/roles";
import { CREST_LABEL, FONT_LABEL, PATTERN_LABEL, TECHNIQUE_LABEL, printed, rupiah, tanggal, waktu } from "@/lib/types";

type Props = { params: Promise<{ id: string }> };
const load = async (id: string) => (isUuid(id) ? getOrder(id).catch(() => null) : null);
/** Judul halaman menjadi nama berkas PDF. */
export async function generateMetadata({ params }: Props) {
  const o = await load((await params).id);
  return { title: { absolute: `Final Proof ${o?.order_number ?? ""}` }, robots: { index: false } };
}

const Swatch = ({ hex }: { hex: string }) => <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-full border border-sand-400" style={{ background: hex }} /><span className="font-mono">{hex.toUpperCase()}</span></span>;

export default async function ProofSheet({ params }: Props) {
  const { id } = await params;
  const o = (await load(id)) ?? notFound();
  const [proofs, approval, user, { packagings }, { documents: company }] = await Promise.all([proofsOf(id), approvalOf(id), getUser(), catalog(), getContent()]);
  if (!proofs.length) notFound();
  const at = new Date(proofs[0]!.created_at).toISOString(), owner = user?.id === o.user_id || can(await getStaff(), "orders", "finance", "qc"),
    // Ketentuan panjang dari CMS tidak muat bersama persetujuan di satu lembar A4.
    long = JSON.stringify(approval.terms?.items ?? []).length > 2400, pages = o.items.length + (long ? 2 : 1);
  const sheet = (n: number) => ({ title: "Final Proof", number: o.order_number, company, page: [n, pages] as [number, number] });
  const termsList = approval.terms && <>
          <h3 className="mt-6 border-t border-sand-300 pt-4 text-sm font-semibold">Ketentuan dan batasan</h3>
          <ol className="mt-3 gap-8 sm:columns-2 sm:text-[10.5px]">{approval.terms.items.map((t, n) => <li key={n} className="mb-2.5 break-inside-avoid"><p className="font-semibold">{n + 1}. {t.title}</p><p className="text-ink-muted">{t.text}</p></li>)}</ol>
  </>;
  const agreement = (
        <div className="mt-5 break-inside-avoid border border-ink p-5">
          <h3 className="text-sm font-semibold">Pernyataan persetujuan pelanggan</h3>
          <ul className="mt-2 space-y-1">{(approval.terms?.statements ?? STATEMENTS.slice(0, 2).map((s) => s.text)).map((s) => <li key={s} className="flex gap-2"><span aria-hidden>✓</span>{s}</li>)}</ul>
          <Facts className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-sand-300 pt-4 sm:grid-cols-4" rows={[["Disetujui oleh", approval.terms?.by ?? approval.name], ["Waktu", waktu(at)], ["Revisi desain", String(o.rev)], ["Versi ketentuan", approval.terms && <span className="font-mono">{approval.terms.version}</span>]]} />
          <p className="mt-3 text-ink-muted">Persetujuan dicatat secara elektronik saat proof dikunci di dijiwa.merch, tanpa tanda tangan basah.{approval.terms?.legal && <> <a href={`/orders/${id}/terms`} className="font-semibold text-ink underline underline-offset-2">Buka Syarat & Ketentuan yang disetujui</a></>}</p>
        </div>
  );
  return (
    <Documents back={`/orders/${id}`} label="Unduh proof PDF">
      {o.items.map((i, n) => {
        const p = proofs.find((x) => x.item_id === i.id), a = i.sku.print_area_spec, d = i.design, mono = isMono(i.technique);
        const w = a.width_mm + 2 * a.bleed_mm, h = a.height_mm + 2 * a.bleed_mm;
        return (
          <Sheet key={i.id} {...sheet(n + 1)}>
            <Facts className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4" rows={[["Pemesan", approval.company || approval.name], ["Jumlah", `${o.qty.toLocaleString("id-ID")} pcs`], ["Tiba sebelum", tanggal(o.target_date)], ["Disetujui", tanggal(at)]]} />
            <div className="mt-6 flex items-end justify-between gap-4"><h2 className="font-serif text-2xl font-semibold leading-tight">{i.sku.name}</h2><p className="shrink-0 text-ink-muted">Produk {n + 1} dari {o.items.length}</p></div>
            {p && <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <figure><div className="grid h-[84mm] place-items-center bg-sand-100"><img src={p.mockup_url} alt={`Pratinjau 3D ${i.sku.name}`} className="max-h-[84mm] max-w-full object-contain" /></div><figcaption className="mt-2 text-ink-muted">Pratinjau 3D, ilustrasi hasil jadi.</figcaption></figure>
              <figure><div className="grid h-[84mm] place-items-center bg-sand-100 p-[5mm]">
                <div className="relative" style={{ aspectRatio: `${w} / ${h}`, width: `min(100%, ${((74 * w) / h).toFixed(1)}mm)`, background: mono ? "#fff" : (i.sku.surface ?? d.productColor) }}>
                  <img src={p.print_file_url} alt="Artwork siap cetak" className="block size-full" />
                  <span aria-hidden className="absolute border border-dashed border-white mix-blend-difference" style={{ inset: `${(a.bleed_mm / h) * 100}% ${(a.bleed_mm / w) * 100}%` }} />
                </div></div><figcaption className="mt-2 text-ink-muted">Artwork {a.width_mm} × {a.height_mm} mm. Garis putus-putus adalah batas area cetak{mono && "; hitam berarti bagian yang dikerjakan mesin"}.</figcaption></figure>
            </div>}
            <div className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
              <Spec title="Isi desain" rows={[["Teks tercetak", printed(d).join(", ") || "Tanpa teks"], ["Bentuk inisial", d.monogram && !d.logo ? CREST_LABEL[d.crest ?? "ring"] : ""], ["Tautan QR", d.qr], ["Logo atau gambar", d.logo ? (d.logo.ai ? "Gambar AI" : "Logo pelanggan") : ""], ["Huruf", FONT_LABEL[d.font]], ["Motif", PATTERN_LABEL[d.pattern]],
                ["Warna produk", i.sku.surface ? "Warna asli bahan" : <Swatch hex={d.productColor} />], ["Warna cetak", mono ? "Satu nada, mengikuti bahan" : <span className="flex flex-wrap justify-end gap-x-3"><Swatch hex={d.ink} />{d.accent !== d.ink && <Swatch hex={d.accent} />}</span>]]} />
              <Spec title="Spesifikasi produksi" rows={[["Teknik", TECHNIQUE_LABEL[i.technique]], ["Ukuran produk", i.size], ["Area cetak", `${a.width_mm} × ${a.height_mm} mm`], ["Bleed", `${a.bleed_mm} mm`], ["Resolusi", `${a.min_dpi} DPI`], ["Pemeriksaan berkas", p && (p.qa_score >= PASS_SCORE ? "Siap cetak" : "Diperiksa manual oleh tim")], ["ID berkas cetak", p && <span className="font-mono">{p.print_file_url.split("/").pop()!.slice(0, 8).toUpperCase()}</span>]]} />
            </div>
            {p && p.qa_flags.length > 0 && <div className="mt-5 border-l-2 border-amber pl-3"><p className="font-semibold">Catatan pemeriksaan</p><ul>{p.qa_flags.map((f) => <li key={f.message}>{f.message}</li>)}</ul></div>}
          </Sheet>
        );
      })}
      <Sheet {...sheet(o.items.length + 1)}>
        <h2 className="font-serif text-2xl font-semibold">Ringkasan dan persetujuan</h2>
        <Facts className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 sm:[&>:nth-child(7)]:col-span-2" rows={[["Isi paket", o.items.map((i) => i.sku.name).join(", ")], ["Kemasan", packagings.find((p) => p.code === o.packaging)?.name], ["Jumlah", `${o.qty.toLocaleString("id-ID")} paket`], ["Total pesanan", rupiah(o.total_price) + (o.ppn ? `, termasuk PPN ${rupiah(o.ppn)}` : "")], ...(owner ? [["Penerima", approval.name], ["WhatsApp", approval.phone], ["Alamat pengiriman", approval.map ? <>{approval.address} <a href={approval.map} target="_blank" rel="noreferrer" className="underline underline-offset-2">Titik Google Maps</a></> : approval.address]] as [string, React.ReactNode][] : [])]} />
        {!long && termsList}
        {agreement}
      </Sheet>
      {long && <Sheet {...sheet(pages)}>{termsList}</Sheet>}
    </Documents>
  );
}
const Spec = ({ title, rows }: { title: string; rows: [string, React.ReactNode][] }) => (
  <section><h3 className="border-b border-ink pb-1.5 text-sm font-semibold">{title}</h3><dl className="divide-y divide-sand-200">{rows.filter(([, v]) => v).map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-1.5"><dt className="shrink-0 text-ink-muted">{k}</dt><dd className="min-w-0 break-words text-right font-semibold">{v}</dd></div>)}</dl></section>
);
