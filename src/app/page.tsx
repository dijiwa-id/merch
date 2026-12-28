import Link from "@/components/Link";
import { HeroStage } from "@/components/HeroStage";
import { Offerings } from "@/components/Offerings";
import { SiteFooter, SiteHeader } from "@/components/Site";
import { Testimonials } from "@/components/Testimonials";
import { addDays, today } from "@/lib/pricing";
import { published } from "@/lib/testimonials";

export default async function Home() {
  const stories = await published();
  return (
    <div className="bg-white">
      <div className="p-2.5"><HeroStage targetDate={addDays(today(), 45)}><SiteHeader light /></HeroStage></div>

      <section className="mx-auto grid max-w-7xl gap-6 px-5 py-20 sm:px-8 md:grid-cols-12 lg:gap-8 lg:py-28">
        <div className="flex flex-col justify-between gap-6 md:col-span-3">
          <div><h2 className="font-serif text-5xl font-semibold leading-none">The Art of Dijiwa</h2><p className="mt-4 text-sm leading-relaxed text-ink-muted">Bahan pilihan, desain yang presisi, dan sentuhan akhir oleh tangan.</p></div>
          <img src="/photos/tatakan.webp" alt="Tatakan kayu bergrafir dijiwa.merch di samping mangkuk keramik dan gelas" loading="lazy" className="aspect-square w-full rounded-2xl object-cover" />
        </div>
        <div className="flex flex-col justify-between gap-6 md:col-span-4">
          <img src="/photos/tote-pouch.webp" alt="Totebag, pouch kanvas, dan kotak hadiah dijiwa.merch di atas meja kayu" loading="lazy" className="aspect-[4/3] w-full rounded-2xl object-cover" />
          <div className="pb-2"><p className="font-serif text-3xl font-semibold leading-tight">Diperiksa dulu, baru diproduksi.</p><p className="mt-3 text-sm leading-relaxed text-ink-muted">Setiap desain diperiksa terhadap area cetak, ukuran huruf, dan kontras produk aslinya sebelum Anda membayar.</p></div>
        </div>
        <Link href="/catalog" className="group relative min-h-80 overflow-hidden rounded-3xl bg-sand-100 md:col-span-5">
          <img src="/photos/tote-tumbler.webp" alt="Totebag kanvas, tumbler, dan pouch dijiwa.merch dengan daun eukaliptus" loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105" />
          <span className="absolute right-5 top-5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold shadow-md transition-colors group-hover:bg-ink group-hover:text-white">Lihat semua produk</span>
        </Link>
      </section>

      <Offerings />

      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        <h2 className="max-w-2xl font-serif text-5xl font-semibold leading-none text-balance">Dari angka budget sampai paket di tangan tamu</h2>
        <ol className="mt-12 grid gap-x-8 gap-y-10 border-t border-ink pt-6 sm:grid-cols-2 lg:grid-cols-4">
          {[["Sebutkan budget", "Kami hanya menampilkan paket yang muat di budget, jumlah, dan tanggal Anda."], ["Rancang di Studio 3D", "Tulis nama, pilih warna dan motif. Harga ikut berubah saat itu juga."], ["Kunci proof, bayar DP", "Setelah ejaan disetujui dan DP 50% masuk, slot mesin Anda aman."], ["Pantau sampai tiba", "Foto QC dan nomor resi muncul di halaman pesanan. Pelunasan setelah lolos QC."]].map(([t, s], i) => (
            <li key={t}><span className="font-mono text-sm text-amber">{i + 1}</span><h3 className="mt-3 text-lg font-semibold">{t}</h3><p className="mt-2 text-sm leading-relaxed text-ink-muted">{s}</p></li>
          ))}
        </ol>
      </section>

      <div className="p-2.5">
        <section className="relative isolate flex min-h-96 flex-col justify-between gap-10 overflow-hidden rounded-3xl bg-ink p-7 text-white sm:rounded-[32px] sm:p-14">
          <img src="/photos/banner.webp" alt="" loading="lazy" className="-z-10 max-w-none object-cover object-right max-xl:-mx-7 max-xl:-mt-7 max-xl:aspect-[1.95] max-xl:w-[calc(100%+3.5rem)] sm:max-xl:-mx-14 sm:max-xl:-mt-14 sm:max-xl:w-[calc(100%+7rem)] xl:absolute xl:inset-0 xl:size-full" />
          <h2 className="max-w-xl font-serif text-5xl font-semibold leading-[1.02] text-balance">Mulai dari budget Anda, selesai dengan souvenir yang disimpan.</h2>
          <Link href="/onboarding" className="btn self-start !bg-white !px-7 !text-ink hover:!bg-sand-200">Mulai pesan</Link>
        </section>
      </div>

      <Testimonials rows={stories} />
      <SiteFooter />
    </div>
  );
}
