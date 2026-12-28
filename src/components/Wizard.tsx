"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, message } from "@/lib/api";
import { LIBRARY, MOOD_INFO, suited } from "@/lib/concepts";
import { FEATURED } from "@/lib/pricing";
import { adapt } from "@/lib/preflight";
import { MOODS, SEGMENTS, rupiah, tanggal, thumbOf, type Design, type Mood, type Profile, type PublicSku, type Segment } from "@/lib/types";
import { Viewer3D } from "./Viewer3D";
import { GoogleButton } from "./Google";
import { ProfileFields, saveProfile, type Google } from "./Profile";
import { Notice } from "./ui";
import { useAllocation } from "./useAllocation";

const SEGMENT_INFO: Record<Segment, { name: string; note: string; thumb: string; mood: Mood }> = {
  WEDDING: { name: "Pernikahan", note: "Nama pasangan, warna selaras undangan, dan tanggal acara yang dikunci sejak awal.", thumb: "wedding", mood: "luxury" },
  CORPORATE: { name: "Korporat", note: "Logo konsisten sesuai brand guideline, invoice resmi, dan harga bertingkat.", thumb: "corporate", mood: "corporate" },
  UMKM: { name: "UMKM & HORECA", note: "Biaya per unit efisien, kode QR ke media sosial, dan pesan ulang satu klik.", thumb: "umkm", mood: "nusantara" },
};
const STEPS = ["Segmen & data diri", "Budget & jumlah", "Gaya & teks", "Ringkasan"];

export function Wizard({ saved, min, start, extra: wanted, pack, google, verified, viaGoogle }: { google: Google; verified: boolean; viaGoogle: boolean; pack: boolean; saved: Profile | null; min: string; start: { segment: Segment | null; budget: number; qty: number; targetDate: string }; extra: Pick<PublicSku, "code" | "name"> | null }) {
  const [step, setStep] = useState(start.segment && saved && (start.segment !== "CORPORATE" || saved.company) ? 1 : 0);
  const [profile, setProfile] = useState(saved);
  const [segment, setSegment] = useState<Segment>(start.segment ?? "WEDDING");
  const [budget, setBudget] = useState(start.budget);
  const [qty, setQty] = useState(start.qty);
  const [targetDate, setTargetDate] = useState(start.targetDate);
  const [picked, setPicked] = useState<string>(pack ? FEATURED : "Balanced");
  const [mood, setMood] = useState<Mood>(SEGMENT_INFO[segment].mood);
  const [main, setMain] = useState("");
  const [sub, setSub] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [extra, setExtra] = useState(wanted);
  const { data, error: allocError, loading } = useAllocation({ budget, qty, targetDate, segment, sku: extra?.code });
  const best = data?.featured, fits = best && best.total <= budget && best.earliest <= targetDate && (!extra || best.items.some((i) => i.sku.code === extra.code));
  const options = [...(fits ? [best] : []), ...(data?.tiers ?? [])];
  const tier = options.find((t) => t.tier === picked) ?? options.at(-1);
  const router = useRouter();
  // Mesin 3D diunduh selagi pelanggan mengisi langkah pertama.
  useEffect(() => { import("@/lib/viewer").catch(() => {}); }, []);
  const head = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } head.current?.focus(); scrollTo({ top: 0 }); }, [step]);

  const item = tier?.items[0];
  const { name: _n, rationale: _r, ...concept } = LIBRARY[mood][0];
  const base: Design = { ...concept, main: main || "Nama Anda", sub, mood, qr: "", logo: null };
  // Sepulang dari Google, pilihan yang sudah dibuat tetap terisi lewat alamat ini.
  const needGoogle = viaGoogle && !profile && !google;
  const back = `/onboarding?${new URLSearchParams({ segment, budget: String(budget), qty: String(qty), ...(extra && { sku: extra.code }), ...(pack && { paket: "1" }) })}`;
  const ok = [!needGoogle, !!tier && !loading, main.trim().length > 0, !!tier][step];

  const next = async (form: HTMLFormElement) => {
    if (step === 3) return submit();
    setError("");
    if (step === 0) {
      setBusy(true);
      try { setProfile(await saveProfile(form)); } catch (e) { return setError(message(e)); } finally { setBusy(false); }
    }
    setStep(step + 1);
  };
  const submit = async () => {
    if (!tier) return;
    setBusy(true); setError("");
    try {
      const { id } = await api<{ id: string }>("orders", "POST", { segment, budget, qty, targetDate, mood, main, sub, packaging: tier.packaging.code, skus: tier.items.map((i) => i.sku.code) });
      router.push(`/studio/canvas/${id}`);
    } catch (e) { setError(message(e)); setBusy(false); }
  };
  const title = (t: string, s: string) => (
    <div className="mx-auto mb-8 max-w-xl text-center"><h1 ref={head} tabIndex={-1} className="font-serif text-4xl font-semibold leading-tight text-balance focus:outline-none">{t}</h1><p className="mt-2 text-sm leading-relaxed text-ink-muted">{s}</p></div>
  );

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ok && !busy) next(e.currentTarget); }}>
      <ol className="mx-auto mb-8 grid max-w-3xl grid-cols-4 gap-2">
        {STEPS.map((s, i) => (
          <li key={s}><button type="button" disabled={i > step} aria-current={i === step ? "step" : undefined} onClick={() => setStep(i)} className="w-full text-left text-xs text-ink-soft enabled:hover:text-ink aria-[current]:font-semibold aria-[current]:text-ink sm:text-sm">
            <span className={`mb-2 block h-1.5 rounded-full transition-colors duration-500 ${i <= step ? "bg-ink" : "bg-sand-200"}`} />{s}</button></li>
        ))}
      </ol>

      <div className="card rounded-[32px] p-5 sm:p-10">
        <div key={step} className="animate-rise">
          {step === 0 && <>
            {title("Untuk momen apa souvenir ini?", "Segmen menentukan barang, kemasan, dan gaya yang kami sarankan.")}
            <div className="grid gap-4 md:grid-cols-3">
              {SEGMENTS.map((s) => (
                <button key={s} type="button" aria-pressed={segment === s} onClick={() => { setSegment(s); setMood(SEGMENT_INFO[s].mood); }} className="pick group !rounded-3xl max-md:flex max-md:items-center max-md:gap-4">
                  <span className="block overflow-hidden rounded-2xl bg-sand-100 max-md:w-28 max-md:shrink-0"><img src={`/packs/${SEGMENT_INFO[s].thumb}.webp`} alt="" className="aspect-[4/3] w-full object-cover transition-transform duration-700 group-hover:scale-105" /></span>
                  <span className="block md:mt-4 md:px-1 md:pb-1"><span className="font-serif text-2xl font-semibold">{SEGMENT_INFO[s].name}</span><span className="mt-1 block text-sm leading-relaxed text-ink-muted">{SEGMENT_INFO[s].note}</span></span>
                </button>
              ))}
            </div>
            <fieldset className="mt-8 border-t border-sand-200 pt-6">
              <legend className="sr-only">Data diri</legend>
              <h2 className="font-serif text-2xl font-semibold">Data diri pemesan</h2>
              <p className="mb-5 mt-1 text-sm text-ink-muted">Cukup diisi sekali. Kontak ini mengisi proof dan invoice Anda secara otomatis.{!profile && <> Sudah punya akun? <a href="/login?next=/onboarding" className="font-semibold text-amber underline underline-offset-4">Masuk</a></>}</p>
              {needGoogle ? <div className="max-w-sm space-y-3"><GoogleButton next={back} /><p className="text-sm text-ink-muted">Email Anda diverifikasi lewat Google, tanpa kata sandi baru. Setelah itu tinggal mengisi nomor WhatsApp.</p></div>
                : <ProfileFields value={profile} company={segment === "CORPORATE"} google={google} verified={verified} later />}
            </fieldset>
            {error && <div className="mt-4"><Notice>{error}</Notice></div>}
          </>}

          {step === 1 && <>
            {title("Atur budget dan jumlah", "Hanya paket yang muat di budget, jumlah, dan tanggal Anda yang akan muncul.")}
            <div className="grid gap-6 lg:grid-cols-[7fr_5fr]">
              <div className="space-y-5 self-start rounded-3xl border border-sand-200 bg-sand-50 p-5 sm:p-6">
                <Amount label="Total budget (Rp)" value={budget} min={500_000} max={2_000_000_000} slider={[2_000_000, 50_000_000, 500_000]} onChange={setBudget} />
                <Amount label="Jumlah penerima" value={qty} min={24} max={20_000} slider={[50, 1000, 10]} onChange={setQty} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <label><span className="label">Harus tiba tanggal</span><input type="date" className="field bg-white font-mono" value={targetDate} min={min} required onChange={(e) => e.target.value && setTargetDate(e.target.value)} /></label>
                  <p className="self-end rounded-xl border border-sand-200 bg-white px-4 py-2 text-xs text-ink-muted">Batas per penerima<strong className="block font-mono text-base text-ok">{rupiah(budget / Math.max(qty, 1))}</strong></p>
                </div>
              </div>
              <div aria-live="polite" className={`space-y-3 transition-opacity ${loading ? "opacity-60" : ""}`}>
                {extra && <p className="flex items-center justify-between gap-3 rounded-xl bg-sand-100 px-4 py-2.5 text-sm"><span>Semua paket memuat <strong>{extra.name}</strong></span><button type="button" className="font-semibold text-amber underline underline-offset-4" onClick={() => setExtra(null)}>Lepas</button></p>}
                {allocError && <Notice>{allocError}</Notice>}
                {data?.hint && (
                  <div className="rounded-2xl bg-amber-soft p-5 text-sm leading-relaxed">
                    <p className="font-semibold">Belum ada paket yang muat.</p>
                    {data.hint.minBudget && data.hint.minBudget > budget && <p className="mt-2">Untuk {qty} penerima, budget mulai dari <button type="button" className="font-semibold underline" onClick={() => setBudget(Math.ceil(data.hint!.minBudget! / 500_000) * 500_000)}>{rupiah(data.hint.minBudget)}</button>.</p>}
                    {data.hint.earliest && data.hint.earliest > targetDate && <p className="mt-2">Dengan budget ini, tanggal paling cepat <button type="button" className="font-semibold underline" onClick={() => setTargetDate(data.hint!.earliest!)}>{tanggal(data.hint.earliest)}</button>.</p>}
                  </div>
                )}
                {options.map((t) => (
                  <button key={t.tier} type="button" aria-pressed={t === tier} onClick={() => setPicked(t.tier)} className="pick w-full !p-4">
                    <span className="flex items-baseline justify-between gap-3"><span className="font-serif text-xl font-semibold">{t.tier}</span><span className="font-mono text-sm font-semibold text-amber">{rupiah(t.perUnit)} / paket</span></span>
                    <span className="mt-2 flex items-center gap-3">
                      <span className="flex shrink-0 -space-x-3">{t.items.map((i) => <img key={i.sku.code} src={thumbOf(i.sku)} alt="" className="size-14 rounded-xl border-2 border-white bg-sand-100 object-cover" />)}</span>
                      <span className="text-sm leading-snug">{t.items.map((i) => i.sku.name).join(" + ")}<span className="block text-xs text-ink-soft">{t.packaging.name}, total {rupiah(t.total)}{t.ppn > 0 && " termasuk PPN"}</span></span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </>}

          {step === 2 && <>
            {title("Gaya dan teks wajib", "Pilih nuansa, lalu tulis teks persis seperti yang ingin dicetak.")}
            <div className="grid gap-6 lg:grid-cols-[7fr_5fr]">
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label><span className="label">Nama atau brand</span><input className="field" maxLength={28} required autoComplete="off" placeholder={segment === "WEDDING" ? "Raka & Nadia" : "Nama brand"} value={main} onChange={(e) => setMain(e.target.value)} /></label>
                  <label><span className="label">Tanggal, tagline, atau akun</span><input className="field font-mono" maxLength={32} autoComplete="off" placeholder={segment === "WEDDING" ? "25 . 01 . 2027" : "@akunanda"} value={sub} onChange={(e) => setSub(e.target.value)} /></label>
                </div>
                <div className="grid grid-cols-2 gap-3" role="group" aria-label="Nuansa">
                  {MOODS.map((m) => <button key={m} type="button" className="pick" aria-pressed={mood === m} onClick={() => setMood(m)}><span className="mb-2 flex gap-1.5">{MOOD_INFO[m].swatch.map((c) => <span key={c} className="size-4 rounded-full border border-black/10" style={{ background: c }} />)}</span><span className="block text-sm font-semibold">{MOOD_INFO[m].name}</span><span className="text-xs text-ink-soft">{MOOD_INFO[m].note}</span></button>)}
                </div>
              </div>
              {item && <Viewer3D sku={item.sku} technique={item.technique} design={adapt({ ...base, layout: suited(base.layout, item.sku.model) }, item.sku.print_area_spec, item.technique, item.sku.surface)} spin className="h-80 rounded-3xl bg-linear-to-b from-sand-100 to-sand-200 lg:h-full lg:min-h-96" />}
            </div>
          </>}

          {step === 3 && tier && <>
            {title("Periksa sebelum masuk Studio", "Semua ini masih bisa diubah sampai Final Proof dikunci.")}
            <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-sand-200 bg-sand-50">
              <div className="flex bg-sand-100">{tier.items.map((i) => <img key={i.sku.code} src={thumbOf(i.sku)} alt={i.sku.name} className="aspect-[4/3] min-w-0 flex-1 object-cover" />)}</div>
              <dl className="divide-y divide-sand-200 px-6 text-sm">
                {[["Pemesan", [profile?.name, profile?.company].filter(Boolean).join(", ")], ["WhatsApp", profile?.phone], ["Email", profile?.email], ["Segmen", SEGMENT_INFO[segment].name], ["Paket", `${tier.tier}: ${tier.items.map((i) => i.sku.name).join(" + ")}`], ["Kemasan", tier.packaging.name], ["Jumlah", `${qty} paket`], ["Estimasi total", `${rupiah(tier.total)} dari ${rupiah(budget)}`], ["Tiba sebelum", tanggal(targetDate)], ["Teks", [main, sub].filter(Boolean).join(", ")], ["Nuansa", MOOD_INFO[mood].name]].map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-3"><dt className="text-ink-muted">{k}</dt><dd className="min-w-0 break-words text-right font-semibold">{v}</dd></div>)}
              </dl>
            </div>
            {error && <div className="mx-auto mt-4 max-w-2xl"><Notice>{error}</Notice></div>}
          </>}
        </div>

        <div className="mt-8 flex items-center justify-between border-t border-sand-200 pt-6">
          <button type="button" className="btn-line" disabled={step === 0 || busy} onClick={() => setStep(step - 1)}>Kembali</button>
          <button className="btn" disabled={!ok || busy}>{step < 3 ? (busy ? "Menyimpan…" : "Lanjut") : busy ? "Membuka Studio…" : "Buka Studio 3D"}</button>
        </div>
      </div>
    </form>
  );
}

/** Slider untuk menjelajah, kotak angka untuk nilai pasti di luar rentang slider. */
function Amount({ label, value, min, max, slider: [lo, hi, step], onChange }: { label: string; value: number; min: number; max: number; slider: [number, number, number]; onChange: (n: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => { if (draft !== null) { const n = parseInt(draft.replace(/\D/g, ""), 10); if (n) onChange(Math.min(max, Math.max(min, n))); setDraft(null); } };
  return (
    <div>
      <label className="flex items-center justify-between gap-4 text-sm font-semibold">{label}
        <input inputMode="numeric" className="field !w-44 bg-white text-right font-mono" value={draft ?? value.toLocaleString("id-ID")} onFocus={(e) => e.target.select()} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } }} /></label>
      <input type="range" aria-label={label} min={lo} max={hi} step={step} value={Math.min(hi, Math.max(lo, value))} onChange={(e) => { setDraft(null); onChange(+e.target.value); }} />
    </div>
  );
}
