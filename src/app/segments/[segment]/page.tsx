import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HeroStage } from "@/components/HeroStage";
import { ProductGrid } from "@/components/ProductGrid";
import { SiteFooter, SiteHeader } from "@/components/Site";
import { catalog, publicSku } from "@/lib/orders";
import { addDays, today } from "@/lib/pricing";
import { SEGMENTS, type Segment } from "@/lib/types";

const COPY: Record<Segment, { title: string; points: [string, string][] }> = {
  WEDDING: { title: "Souvenir pernikahan", points: [["Tanggal acara dikunci di awal", "Paket yang tidak bisa selesai tepat waktu tidak kami tawarkan."], ["Ejaan disetujui Anda", "Nama dan tanggal diperiksa lagi di Final Proof sebelum pembayaran."], ["Siap dibagikan", "Setiap paket dikemas satuan dengan kemasan yang Anda pilih."]] },
  CORPORATE: { title: "Hampers dan merchandise korporat", points: [["Logo konsisten", "Simpan logo, warna, dan huruf sekali di Brand Kit, pakai di semua barang."], ["Harga bertingkat", "Harga per unit turun otomatis mulai 100, 300, dan 500 paket."], ["Invoice per tahap", "Invoice DP dan pelunasan bisa diunduh, dan tautannya bisa diteruskan ke bagian keuangan."]] },
  UMKM: { title: "Merchandise UMKM dan HORECA", points: [["Mulai dari jumlah kecil", "Minimal pesan beberapa produk hanya 24 pcs."], ["QR ke akun Anda", "Kode QR diperiksa ukurannya supaya tetap bisa dipindai."], ["Pesan ulang satu klik", "Desain lama langsung menjadi pesanan baru."]] },
};
const parse = (s: string) => SEGMENTS.find((x) => x.toLowerCase() === s);
type Props = { params: Promise<{ segment: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = parse((await params).segment);
  return { title: s && COPY[s].title };
}
export default async function SegmentPage({ params }: Props) {
  const segment = parse((await params).segment) ?? notFound();
  const { skus } = await catalog();
  const fit = skus.filter((s) => s.is_active && s.segments[segment] >= 2).sort((a, b) => b.segments[segment] - a.segments[segment]);
  return (
    <div className="bg-white">
      <div className="p-2.5"><HeroStage targetDate={addDays(today(), 45)} initial={segment}><SiteHeader light /></HeroStage></div>
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <h2 className="font-serif text-5xl font-semibold leading-none">{COPY[segment].title}</h2>
        <dl className="mt-10 grid gap-8 border-t border-ink pt-6 md:grid-cols-3">{COPY[segment].points.map(([t, s]) => <div key={t}><dt className="text-lg font-semibold">{t}</dt><dd className="mt-2 text-sm leading-relaxed text-ink-muted">{s}</dd></div>)}</dl>
        <div className="mt-16"><ProductGrid skus={fit.map(publicSku)} segment={segment} /></div>
      </section>
      <SiteFooter />
    </div>
  );
}
