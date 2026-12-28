"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, message } from "@/lib/api";
import { IMAGE_MODELS, PACKS, type AiImage, type ImageModel, type Pack } from "@/lib/credits";
import { ruleNote } from "@/lib/production";
import { rupiah, type Design, type Technique } from "@/lib/types";
import { Notice } from "./ui";

type Props = {
  orderId: string; itemId: string; technique: Technique; credits: number; paid: boolean; models: ImageModel[]; images: AiImage[];
  applied?: string; onApply: (logo: Design["logo"]) => void; flush: () => Promise<void>;
};

export function AiImagePanel({ orderId, itemId, technique, credits, paid, models, images, applied, onApply, flush }: Props) {
  const router = useRouter();
  const [model, setModel] = useState<ImageModel>(models[0] ?? "gemini");
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState<"" | "draw" | "buy">("");
  const [note, setNote] = useState<{ tone: "bad" | "ok"; text: string } | null>(null);
  const cost = IMAGE_MODELS[model].credits;
  const enough = paid && credits >= cost;

  const run = async (kind: "draw" | "buy", fn: () => Promise<unknown>) => {
    setBusy(kind); setNote(null);
    try { await fn(); } catch (e) { setNote({ tone: "bad", text: message(e) }); } finally { setBusy(""); }
  };
  // Tidak dipasang otomatis: pelanggan bisa saja sudah mengubah desain atau pindah produk selama menunggu.
  const draw = () => run("draw", async () => {
    await flush();
    await api("studio/image", "POST", { orderId, itemId, model, prompt });
    setNote({ tone: "ok", text: "Gambar siap. Klik gambarnya untuk memasang ke produk." });
    router.refresh();
  });
  const buy = (pack: Pack) => run("buy", async () => {
    await flush();
    location.assign((await api<{ url: string }>("credits", "POST", { pack })).url);
  });

  return (
    <section className="space-y-3 py-5">
      <div className="flex items-baseline justify-between"><h2 className="label">Studio AI dijiwa</h2><span className="font-mono text-xs font-semibold text-amber">{credits} kredit</span></div>
      <p className="text-xs leading-relaxed text-ink-muted">Bebas berkreasi, tetap aman diproduksi. Hasilnya otomatis disesuaikan dengan standar {ruleNote(technique)}</p>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); draw(); }}>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Model AI">
          {(Object.keys(IMAGE_MODELS) as ImageModel[]).map((m) => (
            <button key={m} type="button" className="pick !p-3 disabled:opacity-45" aria-pressed={model === m} disabled={!models.includes(m)} onClick={() => setModel(m)}>
              <span className="block text-sm font-semibold">{IMAGE_MODELS[m].name}</span>
              <span className="mt-0.5 block text-xs leading-snug text-ink-muted">{models.includes(m) ? IMAGE_MODELS[m].note : "Belum aktif"}</span>
            </button>
          ))}
        </div>
        <label className="block"><span className="sr-only">Deskripsi gambar</span>
          <textarea className="field" rows={3} required minLength={5} maxLength={300} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Contoh: sepasang burung merak dengan bunga melati" /></label>
        {models.length === 0 && <Notice tone="warn">Belum ada model aktif. Isi kunci API di berkas .env lalu jalankan ulang server.</Notice>}
        <button className="btn w-full" disabled={!!busy || !enough || !models.length}>{busy === "draw" ? "Menggambar…" : `Buat gambar (${cost} kredit)`}</button>
        <p className="text-xs text-ink-soft" role="status">{busy === "draw" ? "Biasanya selesai dalam 2 menit. Anda tetap bisa mengubah desain." : "Jangan meminta logo merek lain, tokoh berhak cipta, atau tulisan. Deskripsi dikirim ke penyedia AI; nama dan tanggal tetap memakai teks Anda."}</p>
      </form>
      {note && <Notice tone={note.tone}>{note.text}</Notice>}
      {images.length > 0 && (
        <ul className="grid grid-cols-4 gap-2" aria-label="Gambar AI Anda">
          {images.map(({ prompt: about, ...i }) => (
            <li key={i.id}><button type="button" className="pick aspect-square w-full !p-1.5" title={about} aria-label={`Pasang gambar: ${about}`} aria-pressed={applied === i.id} onClick={() => onApply(applied === i.id ? null : { ...i, ai: true })}>
              <img src={`/api/v1/files/${i.id}`} alt="" loading="lazy" className="size-full object-contain" />
            </button></li>
          ))}
        </ul>
      )}
      <details open={!enough}>
        <summary className="cursor-pointer text-sm font-semibold text-amber underline underline-offset-4">Beli kredit</summary>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {(Object.keys(PACKS) as Pack[]).map((p) => (
            <button key={p} type="button" className="pick !p-3" disabled={!!busy} onClick={() => buy(p)}>
              <span className="block text-sm font-semibold">{PACKS[p].credits} kredit</span><span className="mt-0.5 block font-mono text-xs text-ink-muted">{rupiah(PACKS[p].price)}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-ink-soft">Gambar AI memakai kredit yang dibeli. Harga sudah termasuk pajak bila dikenakan. Kredit tersimpan di browser ini.</p>
      </details>
    </section>
  );
}
