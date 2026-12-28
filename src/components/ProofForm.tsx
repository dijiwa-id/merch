"use client";
import Link from "@/components/Link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, message } from "@/lib/api";
import { STATEMENTS, type Content } from "@/lib/content";
import { printFile } from "@/lib/artwork";
import { PASS_SCORE } from "@/lib/preflight";
import type { OrderView } from "@/lib/orders";
import { FONT_LABEL, TECHNIQUE_LABEL, printed, rupiah, tanggal, type Profile } from "@/lib/types";
import { ArtPreview } from "./ArtPreview";
import { Consent } from "./Consent";
import { Viewer3D, type ViewerHandle } from "./Viewer3D";
import { Notice } from "./ui";

export function ProofForm({ view, contact, terms, version }: { view: OrderView; contact: Profile | null; terms: Content["documents"]["terms"]; version: string }) {
  const { order, checks } = view;
  const router = useRouter();
  const handles = useRef<Record<string, ViewerHandle | null>>({});
  const [ready, setReady] = useState<Record<string, boolean>>({});
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const waiting = order.items.some((i) => ready[i.id] === undefined);
  const low = checks.some((c) => c.score < PASS_SCORE);
  const blocked = view.total > order.total_budget || view.earliest > order.target_date;

  const lock = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    f.set("rev", String(order.rev)); f.set("total", String(view.total));
    setError("");
    try {
      for (const [n, i] of order.items.entries()) {
        setProgress(`Menyiapkan berkas cetak ${n + 1} dari ${order.items.length}…`);
        const print = await printFile(i.design, i.sku.print_area_spec, i.technique, i.sku.surface);
        f.set(`print-${i.id}`, print, "print.png");
        // Tanpa WebGL, artwork datar menjadi gambar proof.
        f.set(`mockup-${i.id}`, ready[i.id] ? await handles.current[i.id]!.snapshot() : print, "mockup.png");
      }
      setProgress("Mengunci proof…");
      await api(`orders/${order.id}/lock-proof`, "POST", f);
      router.push(`/orders/${order.id}`);
    } catch (err) { setError(message(err)); setProgress(""); }
  };

  return (
    <form onSubmit={lock} className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
      <div className="space-y-5">
        {order.items.map((i, n) => {
          const a = i.sku.print_area_spec, c = checks[n]!;
          return (
            <article key={i.id} className="card grid gap-5 p-5 md:grid-cols-2">
              <Viewer3D ref={(h) => { handles.current[i.id] = h; }} onReady={(ok) => setReady((r) => ({ ...r, [i.id]: ok }))} sku={i.sku} design={i.design} technique={i.technique} className="aspect-square w-full self-start rounded-2xl bg-linear-to-b from-sand-100 to-sand-200" />
              <div>
                <div className="flex items-start justify-between gap-3"><h2 className="font-serif text-2xl font-semibold leading-tight">{i.sku.name}</h2><span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${c.score >= PASS_SCORE ? "bg-ok-soft text-ok" : "bg-amber-soft text-amber"}`}>{c.score >= PASS_SCORE ? "Siap Cetak" : "Perlu Penyesuaian"}</span></div>
                <div className="my-4 grid place-items-center rounded-2xl bg-sand-100 p-4"><ArtPreview sku={i.sku} design={i.design} technique={i.technique} guides className="max-h-60 w-full max-w-72 shadow-md" /></div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm"><dt className="text-ink-muted">Teks</dt><dd className="font-semibold">{printed(i.design).map((s) => <span key={s} className="block">{s}</span>)}{!printed(i.design).length && "Tanpa teks"}</dd><dt className="text-ink-muted">Huruf</dt><dd>{FONT_LABEL[i.design.font]}</dd>{i.design.qr && <><dt className="text-ink-muted">QR</dt><dd className="break-all">{i.design.qr}</dd></>}<dt className="text-ink-muted">Teknik</dt><dd>{TECHNIQUE_LABEL[i.technique]}, {i.size}</dd><dt className="text-ink-muted">Area cetak</dt><dd>{a.width_mm} × {a.height_mm} mm, bleed {a.bleed_mm} mm</dd></dl>
                {c.flags.length > 0 && <ul className="mt-3 space-y-2">{c.flags.map((f) => <li key={f.message}><Notice tone={f.level === "error" ? "bad" : "warn"}>{f.message}</Notice></li>)}</ul>}
              </div>
            </article>
          );
        })}
      </div>

      <div className="card space-y-5 p-5 xl:sticky xl:top-6">
        <dl className="space-y-2 text-sm">
          <Row k={`${order.qty} paket × ${rupiah(view.perUnit)}`} v={rupiah(view.total)} />{view.ppn > 0 && <Row k="Termasuk PPN" v={rupiah(view.ppn)} />}<Row k="Tiba sebelum" v={tanggal(order.target_date)} /><Row k="DP 50% hari ini" v={rupiah(Math.ceil(view.total / 2))} strong />
        </dl>
        <fieldset className="space-y-3 border-t border-sand-200 pt-5">
          <legend className="sr-only">Kontak dan pengiriman</legend>
          <label className="block"><span className="label">Nama penerima</span><input name="name" defaultValue={contact?.name} className="field" required minLength={2} maxLength={120} autoComplete="name" /></label>
          <label className="block"><span className="label">Nomor WhatsApp</span><input name="phone" type="tel" defaultValue={contact?.phone} className="field" required minLength={9} maxLength={25} autoComplete="tel" /></label>
          <label className="block"><span className="label">Alamat pengiriman</span><textarea name="address" defaultValue={contact?.address} className="field" rows={3} required minLength={10} maxLength={500} autoComplete="street-address" /></label>
          {view.ppn > 0 && <label className="block"><span className="label">NPWP atau NIK untuk faktur pajak (opsional)</span><input name="npwp" inputMode="numeric" maxLength={24} className="field font-mono" /></label>}
        </fieldset>
        <fieldset className="space-y-3 border-t border-sand-200 pt-5 text-sm leading-relaxed">
          <legend className="sr-only">Persetujuan</legend>
          <details className="rounded-2xl bg-sand-100 p-4"><summary className="font-semibold">Ketentuan persetujuan proof</summary><ol className="mt-3 max-h-80 space-y-3 overflow-y-auto pr-2" tabIndex={0} aria-label="Isi ketentuan">{terms.map((t, n) => <li key={n}><p className="font-semibold">{n + 1}. {t.title}</p><p className="text-ink-muted">{t.text}</p></li>)}</ol></details>
          <input type="hidden" name="version" value={version} />
          {STATEMENTS.map((s) => <Consent key={s.name} name={s.name}>{s.text}</Consent>)}
          <p className="text-xs text-ink-muted">Centang Anda dicatat bersama nama akun, waktu, dan versi ketentuan sebagai tanda tangan elektronik.</p>
        </fieldset>
        {new Set(order.items.map((i) => printed(i.design).join("|"))).size > 1 && <Notice tone="warn">Teks tidak sama di semua produk: {order.items.map((i) => `${i.sku.name} “${printed(i.design).join(", ")}”`).join("; ")}. Pastikan ini memang disengaja.</Notice>}
        {low && <Notice tone="warn">Ada desain yang perlu penyesuaian. Proof tetap bisa dikunci, tetapi tim kami akan memeriksanya manual dulu.</Notice>}
        {blocked && <Notice>Total atau tanggal belum sesuai. Kembali ke Studio untuk memperbaikinya.</Notice>}
        {error && <Notice>{error}</Notice>}
        <button className="btn w-full" disabled={!!progress || waiting || blocked}>{progress || (waiting ? "Menyiapkan pratinjau…" : "Kunci Final Proof")}</button>
        <p className="text-sm text-ink-muted">Setelah dikunci, desain tidak bisa diubah. <Link href={`/studio/canvas/${order.id}`} className="font-semibold text-amber underline underline-offset-4">Kembali mengedit</Link></p>
      </div>
    </form>
  );
}
const Row = ({ k, v, strong }: { k: string; v: string; strong?: boolean }) => <div className={`flex justify-between gap-4 ${strong ? "text-base font-semibold" : ""}`}><dt className={strong ? "" : "text-ink-muted"}>{k}</dt><dd className="font-mono font-semibold">{v}</dd></div>;
