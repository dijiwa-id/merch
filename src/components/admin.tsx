"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, copy, message } from "@/lib/api";
import { LIBRARY } from "@/lib/concepts";
import type { Field, Values } from "@/lib/fields";
import { adapt } from "@/lib/preflight";
import { inStock, quote } from "@/lib/pricing";
import type { ServiceView } from "@/lib/services";
import { rupiah, type Design, type Sku } from "@/lib/types";
import { Fields, shrink, upload } from "./Fields";
import { Viewer3D, type ViewerHandle } from "./Viewer3D";
import { useAction } from "./actions";
import { Notice } from "./ui";

/** Mengingatkan sebelum tab ditutup saat ada isian yang belum disimpan. */
function useDirty(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);
}

const PREVIEW: Record<string, string> = { legal: "/terms", guide: "/order-guide", segments: "/segments/wedding", catalog: "/catalog" };
export function ContentForm({ id, fields, initial, defaults }: { id: string; fields: Field[]; initial: Values; defaults: Values }) {
  const { busy, error, run } = useAction();
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(true);
  useDirty(!saved);
  const set = (n: Values) => { setV(n); setSaved(false); };
  return (
    <form className="card space-y-6 p-5 sm:p-7" onSubmit={(e) => { e.preventDefault(); run(async () => { await api(`ops/content/${id}`, "PUT", v); setSaved(true); router.refresh(); }); }}>
      <Fields fields={fields} value={v} onChange={set} />
      {error && <Notice>{error}</Notice>}
      <div className="sticky bottom-0 -mx-5 -mb-5 flex flex-wrap items-center gap-3 rounded-b-[28px] border-t border-sand-200 bg-white p-5 sm:-mx-7 sm:-mb-7 sm:px-7">
        <button className="btn" disabled={busy || saved}>{busy ? "Menyimpan…" : saved ? "Tersimpan" : "Simpan draf"}</button>
        <button type="button" className="btn-line" onClick={() => set(defaults)}>Isi dengan teks bawaan</button>
        <a href={`${PREVIEW[id] ?? "/"}?preview=1`} target="_blank" className="ml-auto text-sm font-semibold text-amber underline underline-offset-4">Lihat pratinjau</a>
      </div>
    </form>
  );
}

export function PublishBar({ pending }: { pending: number }) {
  const { busy, error, run } = useAction();
  const router = useRouter();
  const go = (action: string) => run(async () => { await api("ops/content", "POST", { action }); router.refresh(); });
  return (
    <div className="card mb-5 space-y-3 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <p className="mr-auto text-sm" role="status">{pending ? <><strong>{pending} bagian</strong> diubah dan belum tampil ke pengunjung.</> : "Semua konten sudah terbit."}</p>
        <a href="/?preview=1" target="_blank" className="btn-line">Pratinjau</a>
        {pending > 0 && <><button className="btn-line" disabled={busy} onClick={() => confirm("Buang semua perubahan yang belum terbit?") && go("discard")}>Buang draf</button><button className="btn" disabled={busy} onClick={() => go("publish")}>{busy ? "Memproses…" : "Terbitkan"}</button></>}
      </div>
      {error && <Notice>{error}</Notice>}
    </div>
  );
}

const { name: _n, rationale: _r, ...concept } = LIBRARY.botanical[0]!;
const SAMPLE: Design = { ...concept, main: "Nama Anda", sub: "dijiwa.merch", mood: "botanical", qr: "", logo: null };
const TIERS = [100, 300, 500];

/** `copy`: simpan sebagai produk baru berdasarkan `sku`. */
export function SkuForm({ sku, fields, initial, copy }: { sku: Sku; fields: Field[]; initial: Values; copy?: boolean }) {
  const { busy, error, run } = useAction();
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [code, setCode] = useState(""), [stock, setStock] = useState("");
  const [saved, setSaved] = useState(!copy);
  const [photo, setPhoto] = useState("");
  const [shows, setShows] = useState(false);
  const view = useRef<ViewerHandle>(null);
  useDirty(!saved);
  const set = (n: Values) => { setV(n); setSaved(false); };

  const live = { ...sku, ...v } as Sku;
  const area = JSON.stringify(v.print_area_spec), technique = live.techniques[0]?.code ?? "UV_PRINT";
  const show = useMemo(() => {
    const a = JSON.parse(area), spec = a.focus_mm ? a : { ...a, focus_mm: undefined };
    if (!(a.width_mm >= 10 && a.height_mm >= 10)) return null;
    return { sku: { model: sku.model, model_file: v.model_file, image: v.image, name: v.name, surface: v.surface, print_area_spec: spec }, design: adapt(SAMPLE, spec, technique, v.surface) };
  }, [sku.model, v.model_file, v.image, v.name, v.surface, area, technique]);

  // Hitungan yang sama dengan harga pelanggan, tanpa kemasan.
  const prices = [...new Set([Number(live.moq), ...TIERS])].filter((q) => q >= live.moq && q > 0).map((qty) => {
    try { const q = quote([{ sku: live, technique, size: live.sizes[0]!.label }], { code: "", name: "", hpp: 0 }, qty); return { qty, ...q }; } catch { return null; }
  }).filter((p) => p && Number.isFinite(p.total) && p.total > 0);

  return (
    <form className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]" onSubmit={(e) => { e.preventDefault(); run(async () => {
      if (copy) { const { id } = await api<{ id: string }>(`ops/skus/${sku.id}/copy`, "POST", { ...v, code, stock }); setSaved(true); router.push(`/ops/inventory/${id}`); router.refresh(); return; }
      await api(`ops/skus/${sku.id}`, "PUT", v); setSaved(true); router.refresh();
    }); }}>
      <div className="card space-y-6 p-5 sm:p-7">
        {copy && <label className="block"><span className="label">Kode produk baru</span><input className="field font-mono" required minLength={2} maxLength={32} pattern="[a-z0-9][a-z0-9\-]*" title="Huruf kecil, angka, dan tanda hubung" value={code} onChange={(e) => setCode(e.target.value)} /><span className="mt-1.5 block text-xs text-ink-soft">Huruf kecil, angka, dan tanda hubung. Tidak bisa diubah lagi.</span></label>}
        {copy && <label className="block"><span className="label">Stok awal (pcs, opsional)</span><input type="number" className="field font-mono" min={0} max={1_000_000} step={1} value={stock} onChange={(e) => { setStock(e.target.value); setSaved(false); }} /><span className="mt-1 block text-xs text-ink-soft">Barang yang sudah dimiliki, dinilai dengan harga dasar. Kosongkan kalau stoknya tidak dilacak atau barangnya baru akan dibeli.</span></label>}
        <Fields fields={fields} value={v} onChange={set} />
        {error && <Notice>{error}</Notice>}
        <div className="sticky bottom-0 -mx-5 -mb-5 rounded-b-[28px] border-t border-sand-200 bg-white p-5 sm:-mx-7 sm:-mb-7 sm:px-7"><button className="btn" disabled={busy || saved}>{busy ? "Menyimpan…" : saved ? "Tersimpan" : copy ? "Buat produk" : "Simpan perubahan"}</button></div>
      </div>
      <div className="space-y-5 xl:sticky xl:top-6">
        <section className="card space-y-4 p-5"><h2 className="font-serif text-2xl font-semibold">Pratinjau 3D</h2>
          {show && <Viewer3D ref={view} sku={show.sku} design={show.design} technique={technique} onReady={setShows} className="aspect-square rounded-2xl bg-sand-100" />}
          <button type="button" className="btn-line w-full" disabled={!shows || !!photo} onClick={() => run(async () => {
            setPhoto("Membuat foto…");
            try { const url = await upload("file", await shrink(await view.current!.snapshot(), 800, "#F4F1EA"), "foto.webp"); setV((o) => ({ ...o, image: url })); setSaved(false); } finally { setPhoto(""); }
          })}>{photo || "Jadikan foto produk"}</button>
          <p className="text-xs text-ink-soft">Setelah mengganti model, buat juga foto produknya supaya katalog ikut berubah, lalu simpan.</p>
        </section>
        <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Harga publish</h2><p className="mt-1 text-xs text-ink-soft">Teknik dan ukuran bawaan, belum termasuk kemasan.</p>
          <table className="mt-3 w-full text-sm"><thead><tr className="text-left text-xs text-ink-muted"><th className="py-2 font-semibold">Jumlah</th><th className="py-2 text-right font-semibold">Biaya</th><th className="py-2 text-right font-semibold">Publish</th><th className="py-2 text-right font-semibold">Margin</th></tr></thead>
            <tbody className="divide-y divide-sand-200">{prices.map((p) => <tr key={p!.qty}><td className="py-2">{p!.qty} pcs{!inStock(live, p!.qty) && <span className="block text-xs text-bad">stok kurang</span>}</td><td className="py-2 text-right font-mono">{rupiah(p!.cost / p!.qty)}</td><td className="py-2 text-right font-mono font-semibold">{rupiah(p!.perUnit)}</td><td className="py-2 text-right font-mono">{p!.marginPct.toFixed(1)}%</td></tr>)}</tbody></table></section>
      </div>
    </form>
  );
}

export function StockForm({ id, stock }: { id: string; stock: number | null }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [kind, setKind] = useState("COUNT");
  const router = useRouter();
  const send = async (b: object, form?: HTMLFormElement) => {
    setBusy(true); setError("");
    try { await api(`ops/skus/${id}/stock`, "POST", b); form?.reset(); router.refresh(); } catch (e) { setError(message(e)); }
    setBusy(false);
  };
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); send({ kind, qty: +d.get("qty")!, note: d.get("note") }, e.currentTarget); }}>
      <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_2fr]">
        <label className="block"><span className="label">Perubahan</span><select className="field" value={kind} onChange={(e) => setKind(e.target.value)}>{stock !== null && <><option value="OUT">Rusak, hilang, atau sampel (−)</option></>}<option value="COUNT">Hasil hitung fisik (=)</option></select></label>
        <label className="block"><span className="label">Jumlah (pcs)</span><input name="qty" type="number" step={1} min={kind === "COUNT" ? 0 : 1} max={1_000_000} required className="field font-mono" /></label>
        <label className="block"><span className="label">Catatan (opsional)</span><input name="note" maxLength={200} className="field" /></label>
      </div>
      {error && <Notice>{error}</Notice>}
      <div className="flex flex-wrap gap-3"><button className="btn" disabled={busy}>{busy ? "Menyimpan…" : stock === null ? "Mulai lacak stok" : "Catat"}</button>
        {stock !== null && <button type="button" className="btn-line" disabled={busy} onClick={() => confirm("Berhenti melacak stok? Produk ini akan selalu dianggap tersedia.") && send({ kind: "OFF" })}>Berhenti lacak</button>}</div>
    </form>
  );
}

export function CopyText({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return <div className="mt-3 flex flex-wrap items-center gap-3"><code className="min-w-0 flex-1 break-all font-mono text-xs">{value}</code><button type="button" className="btn-line" onClick={() => copy(value).then(() => setDone(true), () => prompt("Salin alamat ini:", value))}>{done ? "Tersalin" : "Salin"}</button></div>;
}

const FROM = { saved: "Disimpan di sini", env: "Dari berkas .env", none: "", broken: "Kunci tersimpan tidak bisa dibuka, isi ulang" };
export function ServiceCard({ s, usage, children }: { s: ServiceView; usage: string | null; children?: React.ReactNode }) {
  const { busy, error, run } = useAction();
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [note, setNote] = useState("");
  const act = (fn: () => Promise<{ note?: string }>, done?: string) => { setNote(""); return run(async () => { const r = await fn(); setNote(r.note ?? done ?? ""); setEdit(false); router.refresh(); }); };
  return (
    <article className="card space-y-4 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div><h3 className="text-lg font-semibold">{s.name}</h3><p className="mt-1 text-sm leading-relaxed text-ink-muted">{s.about}</p></div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${s.on ? "bg-ok-soft text-ok" : s.source === "broken" ? "bg-bad-soft text-bad" : "bg-sand-200 text-ink"}`}>{s.on ? "Tersambung" : s.source === "broken" ? "Bermasalah" : "Belum diatur"}</span>
      </div>
      {(s.source !== "none" || usage) && <p className="text-sm">{s.source !== "none" && <><span className="font-mono">{s.keys[0]!.hint}</span> <span className="text-ink-muted">{FROM[s.source]}. </span></>}{usage}</p>}
      {children}
      {edit ? (
        <form className="space-y-4 border-t border-sand-200 pt-4" autoComplete="off" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget), reset = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "reset";
          const values = Object.fromEntries(s.keys.map((k) => [k.k, k.type === "flag" ? f.has(k.k) : f.get(k.k)]));
          act(() => api(`ops/services/${s.id}`, reset ? "DELETE" : "PUT", { ...(reset ? {} : values), password: f.get("password") }), "Kunci yang tersimpan sudah dihapus.");
        }}>
          {s.keys.map((k) => k.type === "flag" ? <div key={k.k}><label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" name={k.k} defaultChecked={k.hint === "1"} className="size-5 shrink-0 accent-ink" />{k.label}</label>{k.help && <p className="mt-1.5 text-xs text-ink-soft">{k.help}</p>}</div>
            : <label key={k.k} className="block"><span className="label">{k.label}</span><input name={k.k} type={k.type === "secret" ? "password" : k.type} autoComplete="off" spellCheck={false} maxLength={500} required={!k.hint} placeholder={k.hint ? `${k.hint} (kosongkan kalau tidak diganti)` : undefined} className="field font-mono" />{k.help && <span className="mt-1.5 block text-xs text-ink-soft">{k.help}</span>}</label>)}
          <label className="block"><span className="label">Kata sandi admin Anda</span><input name="password" type="password" required autoComplete="current-password" className="field" /></label>
          {error && <Notice>{error}</Notice>}
          <div className="flex flex-wrap gap-2.5"><button className="btn" disabled={busy}>{busy ? "Memeriksa…" : "Tes lalu simpan"}</button><button type="button" className="btn-line" disabled={busy} onClick={() => setEdit(false)}>Batal</button>
            {(s.source === "saved" || s.source === "broken") && <button value="reset" formNoValidate className="btn-line !text-bad sm:ml-auto" disabled={busy}>Hapus kunci</button>}</div>
        </form>
      ) : (
        <>
          {error && <Notice>{error}</Notice>}
          {note && <Notice tone="ok">{note}</Notice>}
          <div className="flex flex-wrap items-center gap-2.5"><button type="button" className={s.on ? "btn-line" : "btn"} onClick={() => { setEdit(true); setNote(""); }}>{s.on ? "Ubah" : "Sambungkan"}</button>
            {s.on && <button type="button" className="btn-line" disabled={busy} onClick={() => act(() => api(`ops/services/${s.id}/test`))}>{busy ? "Menguji…" : "Tes koneksi"}</button>}
            {s.link && <a href={s.link} target="_blank" rel="noreferrer" className="ml-auto text-sm font-semibold text-amber underline underline-offset-4">Buka {s.name}</a>}</div>
        </>
      )}
    </article>
  );
}

/** Hapus atau pulihkan produk; server menolak kalau masih ada stok atau pesanan berjalan. */
export function SkuTrash({ id, name, deleted }: { id: string; name: string; deleted: boolean }) {
  const { busy, error, run } = useAction(), router = useRouter();
  return <div className="space-y-2"><button type="button" className={deleted ? "btn" : "btn-line !text-bad"} disabled={busy} onClick={() => (deleted || confirm(`Hapus ${name} dari inventory dan katalog? Riwayat pesanan dan stoknya tetap tersimpan.`)) && run(async () => { await api(`ops/skus/${id}`, deleted ? "PATCH" : "DELETE"); if (!deleted) router.push("/ops/inventory"); router.refresh(); })}>{busy ? "Memproses…" : deleted ? "Pulihkan produk" : "Hapus produk"}</button>{error && <Notice>{error}</Notice>}</div>;
}
