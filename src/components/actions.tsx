"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, copy, message } from "@/lib/api";
import { RECEIPT } from "@/lib/content";
import { FONTS, FONT_LABEL, rupiah, type Design } from "@/lib/types";
import { Color } from "./Studio";
import { Consent } from "./Consent";
import { Notice } from "./ui";

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setError("");
    try { await fn(); } catch (e) { setError(message(e)); setBusy(false); return; }
    setBusy(false);
  };
  return { busy, error, run };
}

/** Tombol satu aksi yang berpindah halaman sesuai respons server. */
export function GoButton({ path, children, line }: { path: string; children: React.ReactNode; line?: boolean }) {
  const { busy, error, run } = useAction();
  const router = useRouter();
  return (
    <div className="space-y-2">
      <button className={line ? "btn-line" : "btn"} disabled={busy} onClick={() => run(async () => {
        const r = await api<{ url?: string; id?: string; orderId?: string }>(path);
        const to = r.url ?? (r.id ? `/studio/canvas/${r.id}` : `/orders/${r.orderId}`);
        if (!to.startsWith("/")) return location.assign(to);
        router.push(to); router.refresh();
      })}>{busy ? "Memproses…" : children}</button>
      {error && <Notice>{error}</Notice>}
    </div>
  );
}
export const PrintButton = ({ children }: { children: React.ReactNode }) => <button className="btn print:hidden" onClick={() => print()}>{children}</button>;
export function CopyLink() {
  const [done, setDone] = useState(false);
  return <button className="btn-line" onClick={() => copy(location.href).then(() => setDone(true), () => prompt("Salin tautan ini:", location.href))}>{done ? "Tautan tersalin" : "Salin tautan lacak"}</button>;
}

export const Password = ({ name, label, fresh }: { name: string; label: string; fresh?: boolean }) => (
  <label className="block"><span className="label">{label}</span><input name={name} type="password" className="field" required minLength={8} maxLength={200} autoComplete={fresh ? "new-password" : "current-password"} /></label>
);
/** Satu form untuk masuk, mengganti, dan mengatur ulang kata sandi; `next` dibuka setelah berhasil. */
export function AuthForm({ mode, token, next = "/orders" }: { mode: "login" | "change" | "reset"; token?: string; next?: string }) {
  const { busy, error, run } = useAction();
  const [done, setDone] = useState(false);
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const form = e.currentTarget, data = { ...Object.fromEntries(new FormData(form)), token };
      setDone(false);
      run(async () => {
        await (mode === "login" ? api("auth/login", "POST", data) : api("auth/password", "PUT", data));
        if (mode === "change") { form.reset(); setDone(true); } else location.assign(next);
      });
    }}>
      {mode === "login" && <label className="block"><span className="label">Email</span><input name="email" type="email" className="field" required maxLength={254} autoComplete="username" /></label>}
      {mode === "login" && <Password name="password" label="Kata sandi" />}
      {mode === "change" && <Password name="current" label="Kata sandi sekarang" />}
      {mode !== "login" && <Password name="password" label="Kata sandi baru (minimal 8 karakter)" fresh />}
      {error && <Notice>{error}</Notice>}
      {done && <Notice tone="ok">Kata sandi diganti. Perangkat lain sudah dikeluarkan.</Notice>}
      <button className={mode === "change" ? "btn-line" : "btn w-full"} disabled={busy}>{busy ? "Memeriksa…" : mode === "login" ? "Masuk" : mode === "change" ? "Ganti kata sandi" : "Simpan dan masuk"}</button>
    </form>
  );
}
export function Logout({ ops }: { ops?: boolean }) {
  const { busy, error, run } = useAction();
  return <div className="space-y-2"><button className="btn-line w-full" disabled={busy} onClick={() => run(async () => { await api(ops ? "ops/logout" : "auth/logout"); location.assign(ops ? "/ops/login" : "/login"); })}>Keluar</button>{error && <Notice>{error}</Notice>}</div>;
}
/** Membuat tautan atur ulang lalu menyiapkan pesan ke nomor terdaftar; tim yang menekan kirim. */
export function ResetLink({ id, phone, name }: { id: string; phone: string; name: string }) {
  const { busy, error, run } = useAction();
  const [url, setUrl] = useState("");
  if (url) return <a className="font-semibold text-ok underline underline-offset-4" target="_blank" rel="noreferrer" href={`https://wa.me/${phone.slice(1)}?text=${encodeURIComponent(`Halo ${name}, atur ulang kata sandi dijiwa.merch Anda di sini (berlaku 24 jam): ${url}`)}`}>Kirim lewat WhatsApp</a>;
  return <><button className="font-semibold text-amber underline underline-offset-4" disabled={busy} onClick={() => run(async () => setUrl((await api<{ url: string }>(`ops/customers/${id}/reset`)).url))}>{busy ? "Membuat…" : "Buat tautan"}</button>{error && <Notice>{error}</Notice>}</>;
}

export function LoginForm() {
  const { busy, error, run } = useAction();
  return (
    <form className="card w-full max-w-sm space-y-4 p-7" onSubmit={(e) => { e.preventDefault(); const data = Object.fromEntries(new FormData(e.currentTarget)); run(async () => { await api("ops/login", "POST", data); location.assign("/ops"); }); }}>
      <h1 className="font-serif text-3xl font-semibold">Control Tower</h1>
      <label className="block"><span className="label">Email</span><input name="email" type="email" className="field" maxLength={254} autoComplete="username" /><span className="mt-1 block text-xs text-ink-soft">Kosongkan kalau memakai kata sandi pemilik atau kata sandi bersama.</span></label>
      <label className="block"><span className="label">Kata sandi</span><input name="password" type="password" className="field" required autoComplete="current-password" /></label>
      {error && <Notice>{error}</Notice>}
      <button className="btn w-full" disabled={busy}>{busy ? "Memeriksa…" : "Masuk"}</button>
    </form>
  );
}

const STEP = {
  DP_PAID: { to: "PREFLIGHT", label: "Mulai preflight" }, PREFLIGHT: { to: "PRODUCTION", label: "Loloskan ke produksi" }, PRODUCTION: { to: "QC_APPROVED", label: "Loloskan QC" },
  FINAL_PAID: { to: "DISPATCHED", label: "Kirim pesanan" }, DISPATCHED: { to: "DONE", label: "Tandai diterima" },
} as Record<string, { to: string; label: string } | undefined>;

export function Advance({ id, status, needsReason }: { id: string; status: string; needsReason: boolean }) {
  const { busy, error, run } = useAction();
  const router = useRouter();
  const step = STEP[status];
  if (!step) return <p className="text-sm text-ink-muted">{{ PROOF_LOCKED: "Menunggu DP pelanggan.", QC_APPROVED: "Menunggu pelunasan pelanggan.", DONE: "Pesanan selesai.", CANCELLED: "Pesanan dibatalkan. Jangan dikerjakan." }[status] ?? "Pelanggan masih merancang."}</p>;
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); f.set("to", step.to); run(async () => { await api(`ops/jobs/${id}/status`, "PATCH", f); router.refresh(); }); }}>
      {status === "PRODUCTION" && <label className="block"><span className="label">Foto QC (wajib)</span><input type="file" name="photo" required accept="image/png,image/jpeg,image/webp" className="field" /></label>}
      {status === "FINAL_PAID" && <label className="block"><span className="label">Nomor resi</span><input name="tracking" required minLength={4} maxLength={80} className="field font-mono" /></label>}
      {status === "PREFLIGHT" && <label className="block"><span className="label">{needsReason ? "Alasan override (wajib, skor di bawah 80)" : "Catatan produksi"}</span><input name="note" required={needsReason} minLength={needsReason ? 5 : undefined} maxLength={300} className="field" /></label>}
      {error && <Notice>{error}</Notice>}
      <button className="btn" disabled={busy}>{busy ? "Menyimpan…" : step.label}</button>
    </form>
  );
}

/** `max` = biaya paling banyak menurut ketentuan yang disetujui pelanggan. */
export function CancelForm({ id, name, status, paid, max }: { id: string; name: string; status: string; paid: number; max: number }) {
  const { busy, error, run } = useAction();
  const router = useRouter();
  const [fee, setFee] = useState(String(max));
  return (
    <form className="mt-4 space-y-3" onSubmit={(e) => {
      e.preventDefault();
      const note = new FormData(e.currentTarget).get("note");
      if (confirm(`Batalkan ${name}? ${paid ? `${rupiah(paid - +fee)} harus dikembalikan ke pelanggan. ` : ""}Ini tidak bisa diurungkan.`)) run(async () => { await api(`ops/orders/${id}/cancel`, "POST", { status, fee: +fee, note }); router.refresh(); });
    }}>
      {paid > 0 && <label className="block"><span className="label">Biaya pembatalan (Rp)</span><input type="number" required min={0} max={max} step={1} value={fee} onChange={(e) => setFee(e.target.value)} className="field font-mono" /><span className="mt-1 block text-xs text-ink-soft">Paling banyak {rupiah(max)} di tahap ini. Isi 0 bila penyebabnya dari pihak kita. Dikembalikan ke pelanggan: {rupiah(paid - +fee)}.</span></label>}
      <label className="block"><span className="label">Alasan</span><input name="note" required minLength={5} maxLength={300} className="field" /></label>
      {error && <Notice>{error}</Notice>}
      <button className="btn-line" disabled={busy}>{busy ? "Membatalkan…" : "Batalkan pesanan"}</button>
    </form>
  );
}

export function SettingRow({ kind, id, name, unit, value, min, max }: { kind: "machine" | "packaging"; id: string; name: string; unit: string; value: number; min: number; max: number }) {
  const { busy, error, run } = useAction();
  const [saved, setSaved] = useState(false);
  return (
    <li className="py-3">
      <form className="flex flex-wrap items-center justify-between gap-3" onChange={() => setSaved(false)} onSubmit={(e) => { e.preventDefault(); const v = +new FormData(e.currentTarget).get("value")!; run(async () => { await api("ops/settings", "PATCH", { kind, id, value: v }); setSaved(true); }); }}>
        <span className="text-sm font-semibold">{name}<span className="block text-xs font-normal text-ink-soft">{unit}</span></span>
        <span className="flex gap-2"><input name="value" type="number" aria-label={`${name}, ${unit}`} required step={1} min={min} max={max} defaultValue={value} className="field !w-32 font-mono" /><button className="btn-line" disabled={busy}>{busy ? "…" : saved ? "Tersimpan" : "Simpan"}</button></span>
      </form>
      {error && <Notice>{error}</Notice>}
    </li>
  );
}

export function KitForm() {
  const { busy, error, run } = useAction();
  const router = useRouter();
  const [ink, setInk] = useState("#1A1A1D");
  const [accent, setAccent] = useState("#D4AF37");
  const [font, setFont] = useState<Design["font"]>("serif");
  return (
    <form className="card space-y-4 p-6" onSubmit={(e) => {
      e.preventDefault();
      const form = e.currentTarget, d = new FormData(form), logo = d.get("logo") as File;
      run(async () => {
        let logoId = null;
        if (logo.size) { const up = new FormData(); up.set("file", logo); logoId = (await api<{ id: string }>("files", "POST", up)).id; }
        await api("brand-kits", "POST", { name: d.get("name"), ink, accent, font, logoId });
        form.reset(); router.refresh();
      });
    }}>
      <h2 className="font-serif text-2xl font-semibold">Brand kit baru</h2>
      <label className="block"><span className="label">Nama</span><input name="name" className="field" required maxLength={60} /></label>
      <label className="block"><span className="label">Logo (PNG, JPG, atau WebP)</span><input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="field" /></label>
      <div className="flex gap-6"><Color label="Teks" value={ink} onChange={setInk} /><Color label="Motif" value={accent} onChange={setAccent} /></div>
      <label className="block"><span className="label">Huruf</span><select className="field" value={font} onChange={(e) => setFont(e.target.value as Design["font"])}>{FONTS.map((f) => <option key={f} value={f}>{FONT_LABEL[f]}</option>)}</select></label>
      {error && <Notice>{error}</Notice>}
      <button className="btn" disabled={busy}>{busy ? "Menyimpan…" : "Simpan brand kit"}</button>
    </form>
  );
}
export function DeleteKit({ id, name }: { id: string; name: string }) {
  const { busy, error, run } = useAction();
  const router = useRouter();
  return <><button className="text-sm font-semibold text-bad underline underline-offset-4" disabled={busy} onClick={() => confirm(`Hapus brand kit "${name}"?`) && run(async () => { await api("brand-kits", "DELETE", { id }); router.refresh(); })}>Hapus</button>{error && <Notice>{error}</Notice>}</>;
}

/** Konfirmasi penerimaan oleh pemesan: foto, nama penerima, dan pernyataan barang diterima dengan baik. */
export function ReceiptForm({ orderId, name, terms, report }: { orderId: string; name: string; terms: string; report: string }) {
  const { busy, error, run } = useAction();
  const router = useRouter();
  return (
    <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); run(async () => { await api(`orders/${orderId}/receipt`, "POST", d); router.refresh(); }); }}>
      <div><h2 className="font-serif text-2xl font-semibold">Barang sudah diterima?</h2><p className="mt-1 text-sm text-ink-muted">Periksa jumlah dan kondisinya, lalu konfirmasi dengan foto.</p></div>
      <label className="block"><span className="label">Foto barang (1 sampai 3, maksimal 10 MB per foto)</span><input type="file" name="photos" required multiple accept="image/png,image/jpeg,image/webp" className="field" onChange={(e) => e.target.setCustomValidity(e.target.files!.length > 3 ? "Pilih paling banyak 3 foto." : "")} /></label>
      <label className="block"><span className="label">Nama penerima</span><input name="name" className="field" required minLength={2} maxLength={80} defaultValue={name.slice(0, 80)} /></label>
      <label className="block"><span className="label">Catatan (opsional)</span><textarea name="note" className="field" rows={2} maxLength={300} /></label>
      {RECEIPT.map((s) => <Consent key={s.name} name={s.name} href={terms}>{s.text}</Consent>)}
      {error && <Notice>{error}</Notice>}
      <button className="btn w-full" disabled={busy}>{busy ? "Mengirim…" : "Konfirmasi barang diterima"}</button>
      <p className="border-t border-sand-200 pt-4 text-sm text-ink-muted">Ada yang rusak, kurang, atau tidak sesuai? Jangan konfirmasi dulu. <a className="font-semibold text-ink underline underline-offset-4" href={report}>Laporkan lewat email</a> dengan foto dan jumlahnya.</p>
    </form>
  );
}
export function TestimonialForm({ orderId, old, name }: { orderId: string; old?: { name: string; role: string; quote: string; rating: number; status: string }; name: string }) {
  const { busy, error, run } = useAction();
  const router = useRouter();
  return (
    <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.currentTarget)); run(async () => { await api(`orders/${orderId}/testimonial`, "PUT", d); router.refresh(); }); }}>
      <h2 className="font-serif text-2xl font-semibold">Bagaimana hasilnya?</h2>
      {old && <Notice tone={old.status === "PUBLISHED" ? "ok" : "warn"}>{old.status === "PUBLISHED" ? "Testimoni Anda tampil di beranda. Jika diubah, kami periksa lagi dulu." : old.status === "PENDING" ? "Terima kasih. Testimoni Anda sedang kami periksa." : "Testimoni Anda sedang tidak ditampilkan."}</Notice>}
      <label className="block"><span className="label">Nilai</span><select name="rating" className="field" defaultValue={old?.rating ?? 5}>{["Sangat puas", "Puas", "Cukup", "Kurang", "Mengecewakan"].map((l, i) => <option key={l} value={5 - i}>{5 - i} bintang: {l}</option>)}</select></label>
      <label className="block"><span className="label">Cerita Anda (20-400 karakter)</span><textarea name="quote" className="field" rows={4} required minLength={20} maxLength={400} defaultValue={old?.quote} /></label>
      <label className="block"><span className="label">Nama yang ditampilkan</span><input name="name" className="field" required minLength={2} maxLength={80} defaultValue={old?.name ?? name.slice(0, 80)} /></label>
      <label className="block"><span className="label">Jabatan atau acara (opsional)</span><input name="role" className="field" maxLength={80} defaultValue={old?.role} /></label>
      <Consent name="consent">Saya setuju nama dan cerita ini ditampilkan di beranda dijiwa.merch, sesuai Syarat & Ketentuan.</Consent>
      {error && <Notice>{error}</Notice>}
      <button className="btn" disabled={busy}>{busy ? "Mengirim…" : old ? "Simpan perubahan" : "Kirim testimoni"}</button>
    </form>
  );
}
export function TestimonialStatus({ id, status }: { id: string; status: string }) {
  const { busy, error, run } = useAction();
  const router = useRouter();
  const set = (to: string, label: string, cls: string) => status !== to && <button className={cls} disabled={busy} onClick={() => run(async () => { await api(`ops/testimonials/${id}`, "PATCH", { status: to }); router.refresh(); })}>{label}</button>;
  return <div className="space-y-2"><div className="flex gap-2">{set("PUBLISHED", "Tampilkan", "btn")}{set("HIDDEN", "Sembunyikan", "btn-line")}</div>{error && <Notice>{error}</Notice>}</div>;
}
