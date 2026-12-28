"use client";
import Link from "@/components/Link";
import { useState } from "react";
import type { Content } from "@/lib/content";

/** Tab dari mockup; panel tetap dirender agar gambar berikutnya sudah siap saat dipilih. */
export function Offerings({ copy }: { copy: Content["offerings"] }) {
  const [at, setAt] = useState(Math.min(1, copy.items.length - 1));
  return (
    <section className="px-2.5">
      <div className="mx-auto max-w-[1440px] rounded-[28px] bg-sand-200 px-5 py-12 sm:rounded-[36px] sm:px-14 sm:py-20">
        <h2 className="font-serif text-5xl font-semibold leading-none">{copy.title}</h2>
        <div role="tablist" aria-label="Kategori" className="mt-8 flex gap-8 overflow-x-auto border-t border-ink/15 py-6 sm:justify-between"
          onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const n = (at + d + copy.items.length) % copy.items.length; setAt(n); (e.currentTarget.children[n] as HTMLElement).focus(); }}>
          {copy.items.map((o, i) => <button key={i} id={`tab-${i}`} role="tab" aria-selected={i === at} aria-controls={`panel-${i}`} tabIndex={i === at ? 0 : -1} onClick={() => setAt(i)} className="shrink-0 border-b-2 border-transparent pb-1.5 text-lg font-medium text-ink-muted transition-colors hover:text-ink aria-selected:border-ink aria-selected:font-semibold aria-selected:text-ink sm:text-xl">{o.tab}</button>)}
        </div>
        {copy.items.map((o, i) => (
          <div key={i} id={`panel-${i}`} role="tabpanel" aria-labelledby={`tab-${i}`} hidden={i !== at} className="animate-rise">
            <div className="grid items-end gap-8 lg:grid-cols-12 lg:gap-12">
              <img src={o.image} alt={o.image_alt} className="aspect-[16/10] w-full rounded-3xl object-cover lg:col-span-7" />
              <div className="lg:col-span-5"><p className="max-w-md leading-relaxed text-ink-muted">{o.text}</p>
                <Link href={o.href} className="group mt-6 flex max-w-md items-center justify-between border-b border-ink/30 pb-3 text-2xl font-medium transition-colors hover:border-ink">{copy.button}<span aria-hidden className="transition-transform group-hover:translate-x-1.5">→</span></Link></div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
