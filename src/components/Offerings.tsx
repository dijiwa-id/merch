"use client";
import Link from "@/components/Link";
import { useState } from "react";

const ITEMS = [
  { tab: "Hampers korporat", photo: "hampers-korporat", alt: "Kotak hampers berisi tumbler, buku catatan, dan totebag berlogo", href: "/segments/corporate", text: "Buku catatan linen, tumbler, dan hardbox dengan logo yang konsisten di setiap barang, lengkap dengan invoice." },
  { tab: "Hadiah pernikahan", photo: "hadiah-pernikahan", alt: "Kotak hadiah pernikahan berisi tumbler, buku catatan, lilin, dan tatakan kayu bernama pasangan", href: "/segments/wedding", text: "Keramik dan kotak hadiah dengan nama serta tanggal Anda, selaras dengan warna undangan." },
  { tab: "Souvenir tamu", photo: "souvenir-tamu", alt: "Set suvenir tamu biru navy: tumbler, buku catatan, pouch, dan hardbox", href: "/segments/wedding", text: "Barang kecil yang benar-benar dipakai tamu: tatakan kayu, pouch, dan gantungan kunci akrilik." },
  { tab: "UMKM & HORECA", photo: "umkm-horeca", alt: "Kemasan kopi, gelas, sabun, dan gantungan kunci kayu bermerek UMKM", href: "/segments/umkm", text: "Totebag, topi, dan kaos dengan kode QR ke akun Anda. Pesan ulang cukup satu klik." },
];

/** Tab dari mockup; panel tetap dirender agar gambar berikutnya sudah siap saat dipilih. */
export function Offerings() {
  const [at, setAt] = useState(1);
  return (
    <section className="px-2.5">
      <div className="mx-auto max-w-[1440px] rounded-[28px] bg-sand-200 px-5 py-12 sm:rounded-[36px] sm:px-14 sm:py-20">
        <h2 className="font-serif text-5xl font-semibold leading-none">Pilihan utama kami</h2>
        <div role="tablist" aria-label="Kategori" className="mt-8 flex gap-8 overflow-x-auto border-t border-ink/15 py-6 sm:justify-between"
          onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const n = (at + d + ITEMS.length) % ITEMS.length; setAt(n); (e.currentTarget.children[n] as HTMLElement).focus(); }}>
          {ITEMS.map((o, i) => <button key={o.tab} id={`tab-${i}`} role="tab" aria-selected={i === at} aria-controls={`panel-${i}`} tabIndex={i === at ? 0 : -1} onClick={() => setAt(i)} className="shrink-0 border-b-2 border-transparent pb-1.5 text-lg font-medium text-ink-muted transition-colors hover:text-ink aria-selected:border-ink aria-selected:font-semibold aria-selected:text-ink sm:text-xl">{o.tab}</button>)}
        </div>
        {ITEMS.map((o, i) => (
          <div key={o.tab} id={`panel-${i}`} role="tabpanel" aria-labelledby={`tab-${i}`} hidden={i !== at} className="animate-rise">
            <div className="grid items-end gap-8 lg:grid-cols-12 lg:gap-12">
              <img src={`/photos/${o.photo}.webp`} alt={o.alt} className="aspect-[16/10] w-full rounded-3xl object-cover lg:col-span-7" />
              <div className="lg:col-span-5"><p className="max-w-md leading-relaxed text-ink-muted">{o.text}</p>
                <Link href={o.href} className="group mt-6 flex max-w-md items-center justify-between border-b border-ink/30 pb-3 text-2xl font-medium transition-colors hover:border-ink">Lihat paketnya<span aria-hidden className="transition-transform group-hover:translate-x-1.5">→</span></Link></div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
