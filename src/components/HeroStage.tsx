"use client";
import Link from "@/components/Link";
import { useRef, useState } from "react";
import { LIBRARY } from "@/lib/concepts";
import { adapt } from "@/lib/preflight";
import { SEGMENTS, rupiah, type Design, type Mood, type Segment } from "@/lib/types";
import { DotField, type Motif } from "./DotField";
import { Viewer3D } from "./Viewer3D";
import { useAllocation } from "./useAllocation";

const LOOK: Record<Segment, { label: string; mood: Mood; pick: number; main: string; sub: string; glow: string; motif: Motif }> = {
  WEDDING: { label: "Pernikahan", mood: "botanical", pick: 0, main: "Raka & Nadia", sub: "25 . 01 . 2027", glow: "#5c6b5b", motif: "melati" },
  CORPORATE: { label: "Korporat", mood: "corporate", pick: 1, main: "Nama Brand", sub: "Annual Meeting", glow: "#2c4a6e", motif: "deco" },
  UMKM: { label: "UMKM", mood: "nusantara", pick: 0, main: "Kopi Anda", sub: "@akunanda", glow: "#9a4e3a", motif: "kawung" },
};

export function HeroStage({ targetDate, initial = "WEDDING", children }: { targetDate: string; initial?: Segment; children: React.ReactNode }) {
  const [segment, setSegment] = useState<Segment>(initial);
  const [budget, setBudget] = useState(15_000_000);
  const [qty, setQty] = useState(200);
  const [picked, setPicked] = useState("Balanced");
  const { data, error, loading } = useAllocation({ budget, qty, targetDate, segment });
  const look = LOOK[segment];
  const stage = useRef<HTMLDivElement>(null);
  const tier = data?.tiers.find((t) => t.tier === picked) ?? data?.tiers.at(-1);
  const [lead, setLead] = useState<{ sku: string } | null>(null);
  const item = tier?.items.find((i) => i.sku.code === lead?.sku) ?? tier?.items[0];

  const { name: _n, rationale: _r, ...concept } = LIBRARY[look.mood][look.pick]!;
  const design: Design = { ...concept, main: look.main, sub: look.sub, mood: look.mood, qr: "", logo: null };
  const shown = item && { ...item, design: adapt(design, item.sku.print_area_spec, item.technique, item.sku.surface) };
  const query = new URLSearchParams({ segment, budget: String(budget), qty: String(qty) });

  return (
    <section className="relative isolate flex min-h-[calc(100dvh-1.25rem)] flex-col overflow-hidden rounded-3xl bg-ink text-white sm:rounded-[32px]">
      <div aria-hidden className="absolute inset-0 -z-10 transition-colors duration-1000" style={{ backgroundColor: look.glow }} />
      <DotField motif={look.motif} tint={look.glow} stage={stage} />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_70%_at_62%_40%,transparent,#181816e6_85%),linear-gradient(to_top,#181816f2,transparent_55%)]" />
      {children}
      <div className="relative grid flex-1 gap-6 px-5 pb-6 sm:px-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-end lg:px-14 lg:pb-12">
        <div ref={stage} className="lg:absolute lg:inset-y-0 lg:left-[36%] lg:right-[436px]">
          {shown && <Viewer3D key="hero" sku={shown.sku} design={shown.design} technique={shown.technique} spin className="h-[42dvh] lg:h-full" />}
        </div>
        <div className="pointer-events-none relative max-w-xl max-lg:order-first max-lg:pt-4">
          <h1 className="font-serif text-4xl font-medium italic leading-[1.08] text-balance drop-shadow-md lg:max-w-[7.2em] sm:text-5xl xl:text-[3.5rem] 2xl:text-[4rem]">
            “Every gift from a friend is a wish for your happiness”
          </h1>
          <p className="mt-2 text-sm text-white/80">Richard Bach</p>
          <p className="mt-4 max-w-md leading-relaxed text-white/90 max-sm:text-sm">Tentukan budget, lihat souvenir yang pasti bisa diproduksi, lalu beri nama Anda langsung di model 3D.</p>
        </div>

        <div className="relative rounded-3xl border border-white/15 p-6 backdrop-blur-xl transition-colors duration-1000 sm:p-7" style={{ backgroundColor: `color-mix(in srgb, color-mix(in srgb, ${look.glow} 24%, #181816) 82%, transparent)` }}>
          <div className="flex justify-between border-b border-white/15" role="group" aria-label="Segmen">
            {SEGMENTS.map((s) => <button key={s} aria-pressed={segment === s} onClick={() => setSegment(s)} className="-mb-px border-b border-transparent pb-3.5 pt-1 text-sm text-white/75 transition-colors hover:text-white aria-pressed:border-sand-200 aria-pressed:font-semibold aria-pressed:text-sand-200">{LOOK[s].label}</button>)}
          </div>
          <div className="mt-6 space-y-3">
            <Range label="Total budget" text={rupiah(budget)} min={2_000_000} max={50_000_000} step={500_000} value={budget} onChange={setBudget} />
            <Range label="Jumlah penerima" text={`${qty} orang`} min={50} max={1000} step={10} value={qty} onChange={setQty} />
          </div>

          <div className={`mt-4 min-h-44 border-t border-white/15 pt-5 transition-opacity ${loading ? "opacity-60" : ""}`} aria-live="polite">
            {error && <p className="text-sm">{error}</p>}
            {data?.hint && <p className="text-sm leading-relaxed">Belum ada paket untuk angka ini.{data.hint.minBudget ? ` Mulai dari ${rupiah(data.hint.minBudget)} untuk ${qty} penerima.` : ""}</p>}
            {tier && (
              <>
                <div className="flex gap-5" role="group" aria-label="Pilihan paket">
                  {data!.tiers.map((t) => <button key={t.tier} aria-pressed={t === tier} onClick={() => { setPicked(t.tier); setLead(null); }} className="py-1 text-sm text-white/75 transition-colors hover:text-white aria-pressed:font-semibold aria-pressed:text-sand-200">{t.tier}</button>)}
                </div>
                <p className="mt-1.5 flex items-baseline gap-2"><strong className="font-serif text-[2.75rem] font-medium leading-none lining-nums">{rupiah(tier.perUnit)}</strong><span className="text-sm text-white/75">per penerima</span></p>
                <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm" role="group" aria-label="Produk di panggung">
                  {tier.items.map((i) => <button key={i.sku.code} aria-pressed={i === item} onClick={() => setLead({ sku: i.sku.code })} className="border-b border-transparent py-1 text-white/75 transition-colors hover:text-white aria-pressed:border-white/50 aria-pressed:text-white">{i.sku.name}</button>)}
                </div>
                <p className="mt-1 text-sm text-white/75">Kemasan {tier.packaging.name.toLowerCase()}</p>
              </>
            )}
          </div>
          <Link href={`/onboarding?${query}`} className="btn mt-5 min-h-12 w-full !bg-sand-200 !text-ink hover:!bg-white">Rancang paket ini</Link>
        </div>
      </div>
    </section>
  );
}

function Range({ label, text, onChange, ...p }: { label: string; text: string; min: number; max: number; step: number; value: number; onChange: (n: number) => void }) {
  const at = (p.value - p.min) / (p.max - p.min);
  return (
    <label className="block text-sm"><span className="flex items-baseline justify-between"><span className="text-white/75">{label}</span><strong className="text-base font-semibold tabular-nums">{text}</strong></span>
      <input type="range" {...p} aria-valuetext={text} onChange={(e) => onChange(+e.target.value)} className="slim" style={{ "--track": `linear-gradient(to right, var(--color-sand-200) calc(8px + (100% - 16px) * ${at}), #ffffff38 0)` } as React.CSSProperties} /></label>
  );
}
