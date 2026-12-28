"use client";
import Link from "@/components/Link";
import { useRouter } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { api, message } from "@/lib/api";
import { LIBRARY, MOOD_INFO, PRODUCT_COLORS, proposals, type Proposal } from "@/lib/concepts";
import type { OrderView } from "@/lib/orders";
import { PASS_SCORE, preflight } from "@/lib/preflight";
import { CREST_LABEL, CRESTS, HAND_FONTS, MOODS, PATTERNS, PRINT_FONTS, FONT_LABEL, initialsOf, onlyInitials, PATTERN_LABEL, TECHNIQUE_LABEL, modelOf, rupiah, tanggal, type Design, type PublicSku } from "@/lib/types";
import type { AiImage, ImageModel } from "@/lib/credits";
import { AiImagePanel } from "./AiImage";
import { ArtPreview, CrestSwatch, PatternSwatch } from "./ArtPreview";
import { Viewer3D } from "./Viewer3D";
import { Notice } from "./ui";

type Kit = { id: string; name: string; ink: string; accent: string; font: Design["font"]; logo: Design["logo"] };
type Props = { initial: OrderView; skus: PublicSku[]; packagings: { code: string; name: string }[]; kits: Kit[]; ai: boolean; credits: number; /** null: gambar AI tidak ditawarkan. */ aiImage: { paid: boolean; models: ImageModel[]; images: AiImage[] } | null };
type ItemPatch = { sku?: string; technique?: string; size?: string; design?: Design };
type Pending = { qty?: number; budget?: number; targetDate?: string; packaging?: string; items: Record<string, ItemPatch> };

const VIEWS = { hero: "Tiga perempat", front: "Depan", close: "Detail" } as const;
const LAYOUT = { center: "Tengah", band: "Pita bawah", frame: "Bingkai", plaque: "Panel", arch: "Lengkung", medallion: "Medali" };

/** Menggabungkan perubahan dan mengirimnya berurutan, supaya respons lama tidak menimpa yang baru. */
function useAutosave(id: string, onSaved: (v: OrderView, idle: boolean) => void) {
  const pending = useRef<Pending | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const running = useRef<Promise<void> | null>(null);
  const [state, setState] = useState<"saved" | "saving" | "error">("saved");
  const [error, setError] = useState("");

  const flush = useCallback((): Promise<void> => {
    clearTimeout(timer.current);
    // Tanpa ini, fungsi async selesai sebelum penugasan di bawah dan `running` macet pada promise yang sudah tuntas.
    if (!pending.current && !running.current) return Promise.resolve();
    return (running.current ??= (async () => {
      try {
        while (pending.current) {
          const p = pending.current;
          pending.current = null;
          setState("saving");
          try {
            const { items, ...rest } = p;
            onSaved(await api<OrderView>(`orders/${id}`, "PATCH", { ...rest, items: Object.entries(items).map(([itemId, i]) => ({ id: itemId, ...i })) }), !pending.current);
            setState("saved"); setError("");
          } catch (e) {
            // Perubahan yang gagal disimpan dikembalikan ke antrean, di bawah perubahan yang lebih baru.
            const newer = pending.current as Pending | null;
            const merged = { ...p.items };
            for (const [k, v] of Object.entries(newer?.items ?? {})) merged[k] = { ...merged[k], ...v };
            pending.current = { ...p, ...newer, items: merged };
            setState("error"); setError(message(e));
            throw e;
          }
        }
      } finally { running.current = null; }
    })());
  }, [id, onSaved]);

  const save = useCallback((p: Partial<Pending>) => {
    const items = { ...pending.current?.items };
    for (const [k, v] of Object.entries(p.items ?? {})) items[k] = { ...items[k], ...v };
    pending.current = { ...pending.current, ...p, items };
    setState("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flush().catch(() => {}), 450);
  }, [flush]);
  const discard = useCallback(() => { pending.current = null; setState("saved"); setError(""); }, []);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (pending.current || running.current) e.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => { removeEventListener("beforeunload", warn); if (pending.current) flush().catch(() => {}); };
  }, [flush]);
  return { save, flush, discard, state, error };
}

export function Studio({ initial, skus, packagings, kits, ai, credits, aiImage }: Props) {
  const router = useRouter();
  const [view, setView] = useState(initial);
  const [items, setItems] = useState(initial.order.items);
  const [qty, setQty] = useState(initial.order.qty);
  const [budget, setBudget] = useState(initial.order.total_budget);
  const [current, setCurrent] = useState(initial.order.items[0]!.id);
  const [camera, setCamera] = useState<keyof typeof VIEWS>("hero");
  const [spin, setSpin] = useState(false);
  const [ideas, setProposals] = useState<Proposal[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "bad" | "ok"; text: string } | null>(null);

  const onSaved = useCallback((v: OrderView, idle: boolean) => {
    setView(v);
    if (idle) { setItems(v.order.items); setQty(v.order.qty); setBudget(v.order.total_budget); }
  }, []);
  const { save, flush, discard, state, error } = useAutosave(initial.order.id, onSaved);

  const item = items.find((i) => i.id === current)!;
  const { design: d, sku, technique } = item;
  // Ditunda supaya mengetik nama tetap lancar saat semua pratinjau digambar ulang.
  const settled = useDeferredValue(item);
  const templates = useMemo(() => proposals(settled, LIBRARY[settled.design.mood]), [settled]);
  const check = preflight(d, sku.print_area_spec, technique, sku.surface);
  const allPass = items.every((i) => preflight(i.design, i.sku.print_area_spec, i.technique, i.sku.surface).score >= PASS_SCORE);
  const wedding = view.order.segment === "WEDDING";
  const left = budget - view.total;
  const late = view.earliest > view.order.target_date;

  const edit = (patch: Partial<Design>) => {
    const design = { ...d, ...patch };
    setItems((all) => all.map((i) => (i.id === current ? { ...i, design } : i)));
    save({ items: { [current]: { design } } });
  };
  const produce = async (p: ItemPatch) => {
    setNote(null);
    save({ items: { [current]: p } });
    await flush().catch(() => {});
  };
  const copyToAll = () => {
    const { main, sub, qr, logo, font, monogram, crest, initials, initialsOnly } = d;
    const next = items.map((i) => ({ ...i, design: { ...i.design, main, sub, qr, logo, font, monogram, crest, initials, initialsOnly } }));
    setItems(next);
    save({ items: Object.fromEntries(next.map((i) => [i.id, { design: i.design }])) });
    setNote({ tone: "ok", text: "Teks, huruf, inisial, logo, dan QR disalin ke semua produk." });
  };

  const generate = async () => {
    setBusy(true); setNote(null);
    try {
      await flush();
      const out = await api<{ proposals: Proposal[]; credits: number; source: string }>("studio/generate", "POST", { orderId: initial.order.id, itemId: current, mood: d.mood });
      setProposals(out.proposals); router.refresh();
    } catch (e) { setNote({ tone: "bad", text: message(e) }); } finally { setBusy(false); }
  };
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true); setNote(null);
    try {
      const f = new FormData();
      f.set("file", file);
      edit({ logo: await api<NonNullable<Design["logo"]>>("files", "POST", f), monogram: false });
    } catch (e) { setNote({ tone: "bad", text: message(e) }); } finally { setBusy(false); }
  };
  const toProof = async () => {
    setBusy(true);
    try { await flush(); location.assign(`/studio/proof/${initial.order.id}`); }
    catch { setBusy(false); }
  };

  return (
    <>
      <div className="sticky top-0 z-20 -mx-4 mb-5 border-b border-sand-200 bg-sand-50/95 px-4 py-3 backdrop-blur sm:-mx-7 sm:px-7">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <p>Total <strong className="font-mono">{rupiah(view.total)}</strong>{view.ppn > 0 && <span className="block text-xs text-ink-soft">termasuk PPN {rupiah(view.ppn)}</span>}</p>
          <p className="max-sm:hidden">Per paket <strong className="font-mono">{rupiah(view.perUnit)}</strong></p>
          <p className={left < 0 ? "text-bad" : "text-ok"}>{left < 0 ? "Lebih" : "Sisa"} <strong className="font-mono">{rupiah(Math.abs(left))}</strong></p>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${allPass ? "bg-ok-soft text-ok" : "bg-amber-soft text-amber"}`}>{allPass ? "Siap Cetak" : "Perlu Penyesuaian"}</span>
          <span className="text-xs text-ink-soft max-xl:sr-only" role="status">{state === "saving" ? "Menyimpan…" : state === "saved" ? "Tersimpan" : ""}</span>
          <button className="btn ml-auto" onClick={toProof} disabled={busy || left < 0 || late}>Periksa proof</button>
        </div>
        {state === "error" && <div className="mt-2 flex flex-wrap items-center gap-3"><Notice>{error}</Notice><button className="text-sm font-semibold underline" onClick={() => flush().catch(() => {})}>Coba lagi</button><button className="text-sm font-semibold underline" onClick={() => { discard(); onSaved(view, true); }}>Batalkan perubahan</button></div>}
        {left < 0 && <p className="mt-2 text-sm text-bad">Total melewati budget. Kurangi jumlah, ganti kemasan atau teknik, atau naikkan budget.</p>}
        {late && (
          <p className="mt-2 text-sm text-bad">Antrean mesin tidak cukup untuk {tanggal(view.order.target_date)}.{" "}
            <button className="font-semibold underline" onClick={() => save({ targetDate: view.earliest })}>Pakai {tanggal(view.earliest)}</button>
          </p>
        )}
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
        <div className="card overflow-hidden xl:sticky xl:top-24">
          {items.length > 1 && (
            <div className="flex gap-2 overflow-x-auto p-4" role="group" aria-label="Produk dalam paket">
              {items.map((i) => (
                <button key={i.id} aria-pressed={i.id === current} onClick={() => { setCurrent(i.id); setProposals([]); }}
                  className="shrink-0 rounded-full border border-sand-300 px-4 py-2 text-sm font-medium transition-colors hover:bg-sand-100 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white">{i.sku.name}</button>
              ))}
            </div>
          )}
          {items.map((i) => i.id !== current && <link key={i.id} rel="prefetch" href={modelOf(i.sku)} />)}
          <div className="relative bg-linear-to-b from-sand-100 to-sand-200">
            <Viewer3D sku={sku} design={d} technique={technique} view={camera} spin={spin} className="h-[42dvh] min-h-72 xl:h-[54dvh]" />
            <div className="flex justify-center pb-3">
              <div className="flex gap-1 rounded-full border border-sand-200 bg-white p-1" role="group" aria-label="Sudut kamera">
                {Object.entries(VIEWS).map(([k, label]) => <button key={k} aria-pressed={camera === k} onClick={() => setCamera(k as keyof typeof VIEWS)} className="rounded-full px-3 py-1.5 text-xs font-medium transition-colors hover:bg-sand-100 aria-pressed:bg-ink aria-pressed:text-white">{label}</button>)}
                <button aria-pressed={spin} onClick={() => setSpin(!spin)} className="rounded-full px-3 py-1.5 text-xs font-medium transition-colors hover:bg-sand-100 aria-pressed:bg-ink aria-pressed:text-white">Putar</button>
              </div>
            </div>
          </div>
          <div className="grid gap-x-8 gap-y-3 p-5 sm:grid-cols-2">
            <label className="text-sm"><span className="flex justify-between"><span className="text-ink-muted">Jumlah</span><strong className="font-mono">{qty} pcs</strong></span>
              <input type="range" min={Math.max(...items.map((i) => i.sku.moq))} max={Math.max(1000, qty)} step={1} value={qty} onChange={(e) => { setQty(+e.target.value); save({ qty: +e.target.value }); }} /></label>
            <label className="text-sm"><span className="flex justify-between"><span className="text-ink-muted">Budget</span><strong className="font-mono text-amber">{rupiah(budget)}</strong></span>
              <input type="range" min={1_000_000} max={Math.max(50_000_000, budget)} step={250_000} value={budget} onChange={(e) => { setBudget(+e.target.value); save({ budget: +e.target.value }); }} /></label>
          </div>
        </div>

        <div className="card divide-y divide-sand-200 px-5">
          <section className="space-y-3 py-5">
            <div><label className="label" htmlFor="main">Teks utama</label><input id="main" className="field" maxLength={28} value={d.main} onChange={(e) => edit({ main: e.target.value })} /></div>
            <div><label className="label" htmlFor="sub">Tanggal, tagline, atau akun</label><input id="sub" className="field font-mono" maxLength={32} value={d.sub} onChange={(e) => edit({ sub: e.target.value })} /></div>
            {items.length > 1 && <button className="text-sm font-semibold text-amber underline underline-offset-4" onClick={copyToAll}>Pakai di semua produk</button>}
            {check.flags.length > 0 && <ul className="space-y-2">{check.flags.map((f) => <li key={f.message}><Notice tone={f.level === "error" ? "bad" : "warn"}>{f.message}</Notice></li>)}</ul>}
            {note && <Notice tone={note.tone}>{note.text}</Notice>}
          </section>

          {wedding && !d.logo && <InitialsPicker design={d} edit={edit} />}

          <section className="space-y-3 py-5">
            <h2 className="label">Gaya huruf</h2>
            <FontGrid label="Tulisan tangan" fonts={HAND_FONTS} design={d} edit={edit} />
            <FontGrid label="Huruf cetak" fonts={PRINT_FONTS} design={d} edit={edit} />
          </section>

          {sku.tintable && (
            <section className="py-5">
              <h2 className="label">Warna produk</h2>
              <Swatches value={d.productColor} onChange={(productColor) => edit({ productColor })} />
            </section>
          )}

          <section className="space-y-3 py-5">
            <h2 className="label">Gaya template</h2>
            <div className="grid grid-cols-2 gap-2">
              {MOODS.map((m) => (
                <button key={m} className="pick !p-3" aria-pressed={d.mood === m} onClick={() => { edit({ mood: m }); setProposals([]); }}>
                  <span className="mb-1.5 flex gap-1">{MOOD_INFO[m].swatch.map((c) => <span key={c} className="size-3.5 rounded-full border border-black/10" style={{ background: c }} />)}</span>
                  <span className="text-sm font-semibold leading-tight">{MOOD_INFO[m].name}</span>
                </button>
              ))}
            </div>
            {ai && <button className="btn-line w-full" onClick={generate} disabled={busy || credits < 1}>{busy ? "Menyusun konsep…" : "Minta 4 konsep baru dari AI (1 kredit)"}</button>}
            {ai && credits < 1 && <p className="text-sm text-ink-muted">Kredit AI habis. Beli kredit di bagian Gambar AI, atau pakai pengaturan manual di bawah.</p>}
              <ul className="grid grid-cols-2 gap-2" aria-label="Template desain">
                {[...ideas, ...templates].map((p, n) => (
                  <li key={n + p.name}>
                    <button className="pick h-full w-full animate-rise !p-2" title={p.rationale} onClick={() => edit({ ...p.design, main: d.main, sub: d.sub, qr: d.qr, logo: d.logo })}>
                      <ArtPreview sku={sku} design={{ ...p.design, main: d.main, sub: d.sub }} technique={technique} className="mx-auto max-h-36 rounded-lg" />
                      <span className="mt-2 block text-sm font-semibold">{p.name}</span>
                      <span className="mt-0.5 block text-xs leading-snug text-ink-muted">{p.rationale}</span>
                    </button>
                  </li>
                ))}
              </ul>
          </section>

          {aiImage && <AiImagePanel {...aiImage} technique={technique} orderId={initial.order.id} itemId={current} credits={credits} flush={flush} applied={d.logo?.id} onApply={(logo) => edit({ logo, monogram: false })} />}

          <section className="space-y-3 py-5">
            <h2 className="label" id="motif">Motif grafis</h2>
            <div className="grid max-h-80 grid-cols-3 gap-2 overflow-y-auto p-0.5" role="group" aria-labelledby="motif">
              {PATTERNS.map((p) => (
                <button key={p} className="pick overflow-hidden !p-1.5" aria-pressed={d.pattern === p} onClick={() => edit({ pattern: p })}>
                  <PatternSwatch pattern={p} accent={d.accent} base={sku.surface ?? d.productColor} />
                  <span className="mt-1.5 block text-center text-xs font-semibold">{PATTERN_LABEL[p]}</span>
                </button>
              ))}
            </div>
            {d.layout === "center" && d.pattern !== "none" && <p className="text-xs text-ink-muted">Di tata letak Tengah, motif tampil samar di belakang teks. <button className="font-semibold text-amber underline underline-offset-4" onClick={() => edit({ layout: "band" })}>Tampilkan jelas di pita bawah</button></p>}
          </section>

          <Fold title="Tata letak dan warna">
            <Choice label="Tata letak" value={d.layout} options={LAYOUT} onChange={(layout) => edit({ layout })} />
            {technique === "LASER_ENGRAVE" || technique === "EMBOSS"
              ? <p className="text-sm text-ink-muted">{TECHNIQUE_LABEL[technique]} mengikuti warna bahan, jadi tidak memakai tinta.</p>
              : <div className="flex gap-6"><Color label="Teks" value={d.ink} onChange={(ink) => edit({ ink })} /><Color label="Motif" value={d.accent} onChange={(accent) => edit({ accent })} /></div>}
            {!d.logo && !wedding && <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" className="size-4.5 accent-ink" checked={d.monogram} onChange={(e) => edit({ monogram: e.target.checked })} />Tampilkan monogram inisial</label>}
          </Fold>

          <Fold title="Logo, QR, dan brand kit">
            <div>
              <span className="label">Logo (PNG, JPG, atau WebP, maks. 5 MB)</span>
              <div className="flex items-center gap-3">
                {d.logo && <img src={`/api/v1/files/${d.logo.id}`} alt="Logo terpasang" className="size-14 rounded-xl border border-sand-200 bg-sand-100 object-contain p-1" />}
                <label className="btn-line has-focus-visible:outline-2">{d.logo ? "Ganti" : "Unggah logo"}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} /></label>
                {d.logo && <button className="text-sm font-semibold underline" onClick={() => edit({ logo: null })}>Hapus</button>}
              </div>
            </div>
            <QrField key={current} value={d.qr} onChange={(qr) => edit({ qr })} />
            {kits.length > 0 && (
              <div><span className="label">Terapkan brand kit</span><div className="flex flex-wrap gap-2">
                {kits.map((k) => <button key={k.id} className="btn-line" onClick={() => edit({ ink: k.ink, accent: k.accent, font: k.font, ...(k.logo && { logo: k.logo, monogram: false }) })}><span className="size-3.5 rounded-full" style={{ background: k.accent }} />{k.name}</button>)}
              </div></div>
            )}
          </Fold>

          <Fold title="Produk dan kemasan">
            <Select label="Produk" value={sku.code} options={skus.filter((s) => s.code === sku.code || !items.some((i) => i.sku.code === s.code)).map((s) => [s.code, s.name + (s.soldOut ? " (stok habis)" : s.moq > qty ? ` (min. ${s.moq})` : "")])} onChange={(code) => { setProposals([]); produce({ sku: code }); }} />
            {sku.techniques.length > 1 && <Select label="Teknik cetak" value={technique} options={sku.techniques.map((t) => [t, TECHNIQUE_LABEL[t]])} onChange={(t) => produce({ technique: t })} />}
            {sku.sizes.length > 1 && <Select label="Ukuran" value={item.size} options={sku.sizes.map((s) => [s, s])} onChange={(size) => produce({ size })} />}
            <Select label="Kemasan" value={view.order.packaging} options={packagings.map((p) => [p.code, p.name])} onChange={(packaging) => save({ packaging })} />
            <p className="text-sm text-ink-muted">Area cetak {sku.print_area_spec.width_mm} × {sku.print_area_spec.height_mm} mm. Tiba paling cepat {tanggal(view.earliest)}.</p>
          </Fold>
        </div>
      </div>
      <p className="mt-5 text-sm text-ink-muted">Butuh paket yang berbeda sama sekali? <Link href="/onboarding" className="font-semibold text-amber underline underline-offset-4">Ulangi dari budget</Link></p>
    </>
  );
}

type Edit = (patch: Partial<Design>) => void;
const chip = "rounded-full border border-sand-300 px-3.5 py-1.5 text-sm transition-colors hover:border-ink-soft aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white";

/** Contoh memakai teks pelanggan sendiri, supaya bentuk huruf namanya langsung terlihat. */
function FontGrid({ label, fonts, design: d, edit }: { label: string; fonts: readonly Design["font"][]; design: Design; edit: Edit }) {
  const sample = (onlyInitials(d) ? initialsOf(d) : d.main.trim()) || "Nama Anda";
  return (
    <div><p className="mb-1.5 text-xs text-ink-muted">{label}</p>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label={label}>
        {fonts.map((f) => (
          <button key={f} type="button" className="pick !px-3 !py-2" aria-pressed={d.font === f} aria-label={FONT_LABEL[f]} onClick={() => edit({ font: f })}>
            <span aria-hidden className={`block truncate py-1 leading-snug ${fonts === HAND_FONTS ? "text-2xl" : "text-lg"}`} style={{ fontFamily: `var(--f-${f})` }}>{sample}</span>
            <span aria-hidden className="block text-xs text-ink-muted">{FONT_LABEL[f]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const SHOW = { names: "Nama saja", both: "Inisial dan nama", initials: "Inisial saja" };
function InitialsPicker({ design: d, edit }: { design: Design; edit: Edit }) {
  const show = !d.monogram ? "names" : d.initialsOnly ? "initials" : "both";
  return (
    <section className="space-y-3 py-5">
      <Choice label="Nama dan inisial pasangan" value={show} options={SHOW} onChange={(v) => edit({ monogram: v !== "names", initialsOnly: v === "initials" })} />
      {d.monogram && <>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Bentuk inisial">
          {CRESTS.map((k) => (
            <button key={k} type="button" className="pick !p-2" aria-pressed={(d.crest ?? "ring") === k} onClick={() => edit({ crest: k })}>
              <CrestSwatch kind={k} design={d} />
              <span className="mt-1 block text-center text-xs font-semibold">{CREST_LABEL[k]}</span>
            </button>
          ))}
        </div>
        <label className="block text-sm"><span className="mb-1.5 block text-ink-muted">Huruf inisial (maks. 3)</span>
          <input className="field max-w-32 uppercase" maxLength={3} value={d.initials ?? ""} placeholder={initialsOf({ main: d.main })} onChange={(e) => edit({ initials: e.target.value.replace(/[^\p{L}\p{N}]/gu, "") })} /></label>
        <p className="text-xs text-ink-muted">Kosongkan untuk memakai huruf depan dari teks utama. {show === "initials" && "Nama lengkap tidak dicetak."}</p>
      </>}
    </section>
  );
}

const Fold = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <details className="group py-1">
    <summary className="flex list-none items-center justify-between py-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">{title}<span aria-hidden className="text-lg leading-none text-ink-soft transition-transform group-open:rotate-45">+</span></summary>
    <div className="space-y-4 pb-5">{children}</div>
  </details>
);

const Swatches = ({ value, onChange }: { value: string; onChange: (hex: string) => void }) => (
  <div className="flex flex-wrap items-center gap-2.5">
    {PRODUCT_COLORS.map((c) => <button key={c.hex} type="button" aria-label={c.name} title={c.name} aria-pressed={value.toLowerCase() === c.hex.toLowerCase()} onClick={() => onChange(c.hex)} style={{ background: c.hex }} className="size-9 rounded-full border border-black/15 transition-transform hover:scale-110 aria-pressed:ring-2 aria-pressed:ring-ink aria-pressed:ring-offset-2" />)}
  </div>
);

export const Color = ({ label, value, onChange }: { label: string; value: string; onChange: (hex: string) => void }) => (
  <label className="flex items-center gap-2.5 text-sm"><input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-9 w-11 rounded-lg border border-sand-300 bg-white p-1" />{label}</label>
);

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Record<T, string>; onChange: (v: T) => void }) {
  return (
    <fieldset><legend className="label">{label}</legend><div className="flex flex-wrap gap-1.5">
      {(Object.entries(options) as [T, string][]).map(([k, v]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={chip}>{v}</button>)}
    </div></fieldset>
  );
}
const Select = ({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) => (
  <label className="block"><span className="label">{label}</span><select className="field" value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
);

/** Tautan baru diterapkan setelah utuh, supaya autosave tidak menolak ketikan yang belum selesai. */
function QrField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  const ok = !draft || (URL.canParse(draft) && /^https?:/.test(draft));
  return (
    <div><label className="label" htmlFor="qr">Tautan untuk kode QR</label>
      <input id="qr" type="url" className="field" placeholder="https://" maxLength={200} value={draft} aria-invalid={!ok} aria-describedby="qr-hint"
        onChange={(e) => { const v = e.target.value.trim(); setDraft(v); if (!v || (URL.canParse(v) && /^https?:/.test(v))) onChange(v); }} />
      <p id="qr-hint" className={`mt-1.5 text-xs ${ok ? "text-ink-soft" : "text-bad"}`}>{ok ? "Kosongkan jika tidak perlu." : "Tulis tautan lengkap, diawali https://"}</p></div>
  );
}
