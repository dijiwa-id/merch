"use client";
import Link from "@/components/Link";
import { useEffect, useRef, useState } from "react";
import type { Content } from "@/lib/content";
import { PACKAGES } from "@/lib/packages";
import { heroDesign } from "@/lib/packstage";
import { FEATURED } from "@/lib/pricing";
import { adapt } from "@/lib/preflight";
import { SEGMENTS, rupiah, tanggal, type Segment } from "@/lib/types";
import { DotField, type Motif } from "./DotField";
import { PackStage } from "./PackStage";
import { Viewer3D } from "./Viewer3D";
import { useAllocation } from "./useAllocation";

/** Terang dan saturasi ketiga warna disamakan (OKLCH), supaya pergantian kategori hanya mengubah nada warnanya. */
const LOOK: Record<Segment, { glow: string; motif: Motif }> = {
  WEDDING: { glow: "#51684d", motif: "melati" }, CORPORATE: { glow: "#35577e", motif: "deco" }, UMKM: { glow: "#804b36", motif: "kawung" },
};

const MAX_BUDGET = 50_000_000;

export function HeroStage({ targetDate, copy, initial = "WEDDING", autoplay = false, children }: { /** Ketiga paket bergantian sendiri sampai pengunjung menyentuh sesuatu. */ autoplay?: boolean; targetDate: string; copy: Content["hero"]; initial?: Segment; children: React.ReactNode }) {
  const [segment, setSegment] = useState<Segment>(initial);
  const [budget, setBudget] = useState(copy.budget);
  const [qty, setQty] = useState(copy.qty);
  const [picked, setPicked] = useState<string>(FEATURED);
  const { data, error, loading } = useAllocation({ budget, qty, targetDate, segment });
  const look = LOOK[segment];
  const stage = useRef<HTMLDivElement>(null);
  // Jawaban untuk segmen sebelumnya tidak boleh mengisi kotak segmen yang baru dipilih.
  const fresh = data?.segment === segment ? data : null;
  const options = [...(fresh?.featured ? [fresh.featured] : []), ...(fresh?.tiers ?? [])];
  const tier = options.find((t) => t.tier === picked) ?? options[0];
  const packed = tier ? tier.tier === FEATURED : picked === FEATURED;
  const [lead, setLead] = useState<string | null>(null);
  const item = tier?.items.find((i) => i.sku.code === lead) ?? (packed ? undefined : tier?.items[0]);
  const shown = !packed && item && { ...item, design: adapt(heroDesign(segment, copy[segment]), item.sku.print_area_spec, item.technique, item.sku.surface) };
  const [playing, setPlaying] = useState(autoplay), [held, setHeld] = useState(false), [seen, setSeen] = useState(true);
  const [ready, setReady] = useState<Segment | null>(null), [dir, setDir] = useState<1 | -1>(1);
  const root = useRef<HTMLElement>(null);
  const next = SEGMENTS[(SEGMENTS.indexOf(segment) + 1) % SEGMENTS.length]!;
  const show = (s: Segment, d: 1 | -1) => { setDir(d); setSegment(s); setPicked(FEATURED); setLead(null); };
  const open = (s: Segment) => { setPlaying(false); if (s !== segment) show(s, SEGMENTS.indexOf(s) > SEGMENTS.indexOf(segment) ? 1 : -1); else { setPicked(FEATURED); setLead(null); } };
  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)"), sync = () => calm.matches && setPlaying(false);
    sync();
    calm.addEventListener("change", sync);
    const io = new IntersectionObserver(([e]) => setSeen(e!.isIntersecting), { threshold: 0.35 });
    io.observe(root.current!);
    return () => { calm.removeEventListener("change", sync); io.disconnect(); };
  }, []);
  // Model paket berikutnya diunduh selagi yang sekarang tampil, supaya pergantiannya tidak menunggu.
  useEffect(() => {
    if (playing && ready === segment) for (const id of [PACKAGES[next].box, ...PACKAGES[next].slots.map((s) => s.sku)]) fetch(`/models/${id}.glb`, { priority: "low" }).catch(() => {});
  }, [playing, ready, segment, next]);

  // Budget yang cukup untuk paket yang sedang dilihat, dibulatkan ke langkah slider.
  const need = tier ? Math.ceil(tier.total / 500_000) * 500_000 : 0, over = need > budget, late = !!tier && tier.earliest > targetDate;
  const query = new URLSearchParams({ segment, budget: String(Math.max(budget, need)), qty: String(qty), ...(packed ? { paket: "1" } : {}) });

  return (
    <section ref={root} className="relative isolate flex min-h-[calc(100dvh-1.25rem)] flex-col overflow-hidden rounded-3xl bg-ink text-white sm:rounded-[32px]">
      {SEGMENTS.map((s) => <div key={s} aria-hidden className={`absolute inset-0 -z-10 transition-opacity duration-[1400ms] ease-in-out ${s === segment ? "opacity-100" : "opacity-0"}`} style={{ backgroundColor: LOOK[s].glow }} />)}
      <DotField motif={look.motif} tint={look.glow} stage={stage} />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_70%_at_62%_40%,transparent,#181816e6_85%),linear-gradient(to_top,#181816f2,transparent_55%)]" />
      {children}
      <div className="relative grid flex-1 gap-6 px-5 pb-6 sm:px-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-end lg:px-14 lg:pb-12">
        <div ref={stage} onPointerDown={() => setPlaying(false)} className="lg:absolute lg:inset-y-0 lg:left-[36%] lg:right-[436px]">
          {packed && <PackStage segment={segment} text={copy[segment]} items={tier?.items ?? null} failed={!!error} focus={lead} dir={dir} onReady={setReady} className="h-[46dvh] lg:h-full" />}
          {shown && <Viewer3D key="hero" sku={shown.sku} design={shown.design} technique={shown.technique} spin className="h-[46dvh] lg:h-full" />}
          <div onPointerDown={(e) => e.stopPropagation()} className="flex justify-center gap-1 lg:absolute lg:inset-x-0 lg:bottom-8" role="group" aria-label="Pilihan paket 3D">
            {SEGMENTS.map((s) => (
              <button key={s} type="button" aria-pressed={s === segment} aria-label={PACKAGES[s].name} title={PACKAGES[s].name} onClick={() => open(s)} className="group grid h-11 min-w-9 place-items-center">
                <span className={`block h-2 w-2 overflow-hidden rounded-full bg-white/45 transition-[width,background-color] duration-500 group-hover:bg-white/80 group-aria-pressed:w-9 ${playing ? "" : "group-aria-pressed:bg-sand-200"}`}>
                  {/* Bilah ini sekaligus penghitung waktunya: begitu penuh, paket berikutnya masuk. */}
                  {playing && packed && s === segment && ready === s && <span onAnimationEnd={() => show(next, 1)} className="block size-full origin-left animate-fill rounded-full bg-sand-200" style={{ animationPlayState: held || !seen ? "paused" : "running" }} />}
                </span>
              </button>
            ))}
            {autoplay && <button type="button" aria-label={playing ? "Hentikan geser otomatis" : "Putar otomatis"} onClick={() => { setPlaying(!playing); setPicked(FEATURED); setLead(null); }} className="grid size-11 place-items-center text-white/70 transition-colors hover:text-white">
              <svg viewBox="0 0 16 16" className="size-3.5 fill-current" aria-hidden><path d={playing ? "M4 3h3v10H4zM9 3h3v10H9z" : "M5 3l8 5-8 5z"} /></svg>
            </button>}
          </div>
        </div>
        <div className="pointer-events-none relative max-w-xl max-lg:order-first max-lg:pt-4">
          <h1 className="font-serif text-4xl font-medium italic leading-[1.08] text-balance drop-shadow-md lg:max-w-[7.2em] sm:text-5xl xl:text-[3.5rem] 2xl:text-[4rem]">
            {copy.quote}
          </h1>
          {copy.author && <p className="mt-2 text-sm text-white/80">{copy.author}</p>}
          <p className="mt-4 max-w-md leading-relaxed text-white/90 max-sm:text-sm">{copy.text}</p>
        </div>

        <div onPointerDown={() => setPlaying(false)} onKeyDown={(e) => e.key !== "Tab" && setPlaying(false)} onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
          className="relative rounded-3xl border border-white/15 p-6 backdrop-blur-xl transition-colors duration-[1400ms] ease-in-out sm:p-7" style={{ backgroundColor: `color-mix(in srgb, color-mix(in srgb, ${look.glow} 24%, #181816) 82%, transparent)` }}>
          <div className="flex justify-between border-b border-white/15" role="group" aria-label="Segmen">
            {SEGMENTS.map((s) => <button key={s} aria-pressed={segment === s} onClick={() => open(s)} className="-mb-px border-b border-transparent pb-3.5 pt-1 text-sm text-white/75 transition-colors hover:text-white aria-pressed:border-sand-200 aria-pressed:font-semibold aria-pressed:text-sand-200">{copy[s].label}</button>)}
          </div>
          <div className="mt-6 space-y-3">
            <Range label="Total budget" text={rupiah(budget)} min={2_000_000} max={MAX_BUDGET} step={500_000} value={budget} onChange={setBudget} />
            <Range label="Jumlah penerima" text={`${qty} orang`} min={50} max={1000} step={10} value={qty} onChange={setQty} />
          </div>

          <div className={`mt-4 min-h-64 border-t border-white/15 pt-5 transition-opacity duration-500 ${loading ? "opacity-60" : ""}`} aria-live={playing ? "off" : "polite"}>
            {error && <p className="text-sm">{error}</p>}
            {fresh?.hint && !tier && <p className="text-sm leading-relaxed">Belum ada paket untuk angka ini.{fresh.hint.minBudget ? ` Mulai dari ${rupiah(fresh.hint.minBudget)} untuk ${qty} penerima.` : ""}</p>}
            {tier && (
              <div key={segment} className="animate-rise">
                <div className="flex flex-wrap gap-x-4" role="group" aria-label="Pilihan paket">
                  {options.map((t) => <button key={t.tier} aria-pressed={t === tier} onClick={() => { setPicked(t.tier); setLead(null); }} className="py-1 text-sm text-white/75 transition-colors hover:text-white aria-pressed:font-semibold aria-pressed:text-sand-200">{t.tier}</button>)}
                </div>
                <p className="mt-1.5 flex items-baseline gap-2"><strong className="font-serif text-[2.75rem] font-medium leading-none lining-nums">{rupiah(tier.perUnit)}</strong><span className="text-sm text-white/75">per penerima</span></p>
                <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm" role="group" aria-label="Produk di panggung">
                  {tier.items.map((i) => <button key={i.sku.code} aria-pressed={i === item} onClick={() => setLead(packed && lead === i.sku.code ? null : i.sku.code)} className="border-b border-transparent py-1 text-white/75 transition-colors hover:text-white aria-pressed:border-white/50 aria-pressed:text-white">{i.sku.name}</button>)}
                </div>
                <p className="mt-1 text-sm text-white/75">Kemasan {tier.packaging.name.toLowerCase()}{packed && ". Hiasan di gambar tidak termasuk"}</p>
                {(over || late) && <p className="mt-2 text-sm leading-relaxed text-sand-200">Total {rupiah(tier.total)}{over && <>, di atas budget Anda. {need <= MAX_BUDGET && <button type="button" onClick={() => setBudget(need)} className="font-semibold underline underline-offset-4">Sesuaikan budget</button>}</>}{late && <>{over ? " " : ". "}Paling cepat tiba {tanggal(tier.earliest)}.</>}</p>}
              </div>
            )}
          </div>
          <Link href={`/onboarding?${query}`} className="btn mt-5 min-h-12 w-full !bg-sand-200 !text-ink hover:!bg-white">{copy.button}</Link>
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
