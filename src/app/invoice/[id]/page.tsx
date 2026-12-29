import { notFound } from "next/navigation";
import { Documents, Facts, Sheet } from "@/components/Document";
import { getContent } from "@/lib/cms";
import { query } from "@/lib/db";
import { isUuid } from "@/lib/http";
import { approvalOf, catalog, getOrder } from "@/lib/orders";
import type { Payment } from "@/lib/payments";
import { getUser, getStaff } from "@/lib/session";
import { can } from "@/lib/roles";
import { baseOf, rate } from "@/lib/tax";
import { TECHNIQUE_LABEL, rupiah, tanggal, waktu } from "@/lib/types";

type Props = { params: Promise<{ id: string }> };
const load = async (id: string) => (isUuid(id) ? (await query<Payment>("SELECT * FROM payments WHERE id=$1 AND status='PAID' AND order_id IS NOT NULL", [id]))[0] : undefined);
/** Judul halaman menjadi nama berkas PDF. */
export async function generateMetadata({ params }: Props) {
  const p = await load((await params).id);
  return { title: { absolute: p ? `Invoice INV-${p.gateway_id}` : "Invoice" }, robots: { index: false } };
}

export default async function Invoice({ params }: Props) {
  const p = (await load((await params).id)) ?? notFound();
  const [o, buyer, user, { packagings }, { documents: company }] = await Promise.all([getOrder(p.order_id), approvalOf(p.order_id), getUser(), catalog(), getContent()]);
  const dp = p.kind === "DP", before = dp ? 0 : o.total_price - p.amount, left = o.status === "CANCELLED" ? 0 : o.total_price - before - p.amount, net = o.total_price - o.ppn, tax = o.ppn > 0 ? o.tax : null, at = new Date(p.paid_at!).toISOString();
  // Tautan pesanan bisa diteruskan ke orang lain: kontak lengkap hanya untuk pemiliknya dan tim.
  const owner = user?.id === o.user_id || can(await getStaff(), "orders", "finance");
  return (
    <Documents back={`/orders/${o.id}`} label="Unduh invoice PDF">
      <Sheet title="Invoice" number={`INV-${p.gateway_id}`} company={company} page={[1, 1]}>
        <div className="grid gap-6 sm:grid-cols-3">
          <Party title="Dari" name={company.name} lines={[company.address, company.email, company.phone, company.npwp && `NPWP ${company.npwp}`]} />
          <Party title="Untuk" name={buyer.company || buyer.name} lines={[buyer.company && buyer.name, ...(owner ? [buyer.address, buyer.phone, buyer.email, buyer.npwp && `NPWP/NIK ${buyer.npwp}`] : [])]} />
          <Facts className="space-y-2 sm:text-right" rows={[["Tanggal pembayaran", tanggal(at)], ["Nomor pesanan", <span key="n" className="font-mono">{o.order_number}</span>], ["Status", <span key="s" className="text-ok">Lunas{o.status === "CANCELLED" && ", pesanan dibatalkan"}</span>]]} />
        </div>
        <table className="mt-10 w-full">
          <thead className="border-y border-ink text-left"><tr><th scope="col" className="py-2.5 font-semibold">Keterangan</th><th scope="col" className="px-3 text-right font-semibold">Jumlah</th><th scope="col" className="hidden px-3 text-right font-semibold sm:table-cell">Harga per paket{tax && ", sebelum PPN"}</th><th scope="col" className="text-right font-semibold">Total</th></tr></thead>
          <tbody><tr className="border-b border-sand-300 align-top">
            <td className="py-4"><p className="font-semibold">Paket souvenir custom</p><ul className="mt-1 text-ink-muted">{o.items.map((i) => <li key={i.id}>{i.sku.name}, {i.size}, {TECHNIQUE_LABEL[i.technique]}</li>)}<li>Kemasan {packagings.find((k) => k.code === o.packaging)?.name}</li></ul></td>
            <td className="whitespace-nowrap px-3 py-4 text-right tabular-nums">{o.qty.toLocaleString("id-ID")}</td><td className="hidden whitespace-nowrap px-3 py-4 text-right tabular-nums sm:table-cell">{rupiah(net / o.qty)}</td><td className="whitespace-nowrap py-4 text-right font-semibold tabular-nums">{rupiah(net)}</td>
          </tr></tbody>
        </table>
        <dl className="ml-auto mt-5 max-w-[88mm] space-y-2 tabular-nums">
          {tax && <><Sum k="Harga sebelum PPN" v={net} />{tax.num !== tax.den && <Sum k={`Dasar pengenaan pajak (${tax.num}/${tax.den})`} v={baseOf(net, tax)} />}<Sum k={`PPN ${rate(tax.rate)}`} v={o.ppn} /></>}
          <Sum k={tax ? "Total pesanan termasuk PPN" : "Total pesanan"} v={o.total_price} />
          {!dp && <Sum k="DP yang sudah dibayar" v={-before} />}
          <div className="flex items-baseline justify-between gap-4 border-y border-ink py-3"><dt className="text-sm font-semibold">{dp ? "DP 50% dibayar" : "Pelunasan dibayar"}</dt><dd className="font-serif text-2xl font-semibold lining-nums">{rupiah(p.amount)}</dd></div>
          {p.ppn > 0 && <><Sum k="Di dalamnya, harga sebelum PPN" v={p.amount - p.ppn} /><Sum k="Di dalamnya, PPN" v={p.ppn} /></>}
          <Sum k={left ? "Sisa, dibayar setelah lolos QC" : "Sisa tagihan"} v={left} />
        </dl>
        <div className="mt-12 grid gap-6 border-t border-sand-300 pt-5 sm:grid-cols-2">
          <Facts className="space-y-2" rows={[["Referensi pembayaran", <span key="r" className="font-mono">{p.gateway_id}</span>], ["Waktu diterima", waktu(at)], ["Nomor faktur pajak", p.ppn > 0 && (p.tax_invoice ? <span key="f" className="font-mono">{p.tax_invoice}</span> : "Diterbitkan terpisah")]]} />
          <div><p className="text-ink-muted">Catatan</p><p>{company.invoice_note}</p>{o.tax && !o.tax.pkp && <p className="mt-1">Penjual bukan Pengusaha Kena Pajak, jadi tidak ada PPN yang dipungut.</p>}</div>
        </div>
        {p.redirect_url?.startsWith("/pay/") && <p className="mt-6 border border-bad p-3 font-semibold text-bad">Pembayaran simulasi untuk uji coba. Tidak ada uang yang diterima, dan dokumen ini bukan bukti pembayaran.</p>}
      </Sheet>
    </Documents>
  );
}
const Party = ({ title, name, lines }: { title: string; name: string; lines: (string | null | false | undefined)[] }) => <div><h2 className="text-ink-muted">{title}</h2><p className="text-sm font-semibold">{name}</p>{lines.filter(Boolean).map((l) => <p key={l as string} className="break-words">{l}</p>)}</div>;
const Sum = ({ k, v }: { k: string; v: number }) => <div className="flex justify-between gap-4"><dt className="text-ink-muted">{k}</dt><dd>{v < 0 ? `- ${rupiah(-v)}` : rupiah(v)}</dd></div>;
