"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, message } from "@/lib/api";
import type { Profile } from "@/lib/types";
import { Consent } from "./Consent";
import { Notice } from "./ui";

export const saveProfile = (form: HTMLFormElement) => api<Profile>("profile", "PUT", Object.fromEntries(new FormData(form)));

/** Tamu yang emailnya sudah dibuktikan Google tetapi belum menjadi akun. */
export type Google = { name: string; email: string } | null;
/** `short`: hanya data wajib; perusahaan dan alamat bisa diisi belakangan. */
export const ProfileFields = ({ value, company, short, google, verified, later }: { /** Alamat diminta di halaman proof. */ later?: boolean; value: Profile | null; company?: boolean; short?: boolean; google?: Google; verified?: boolean }) => (
  <div className="grid gap-4 sm:grid-cols-2">
    <label><span className="label">Nama lengkap</span><input name="name" className="field" required minLength={2} maxLength={120} autoComplete="name" defaultValue={value?.name ?? google?.name} /></label>
    <label><span className="label">Nomor WhatsApp</span><input name="phone" type="tel" className="field" required minLength={9} maxLength={25} autoComplete="tel" placeholder="0812 3456 7890" defaultValue={value?.phone} /></label>
    <label><span className="label">{google || verified ? "Email (terverifikasi Google)" : "Email"}</span><input name="email" type="email" className="field" required maxLength={254} autoComplete="email" placeholder="nama@email.com" readOnly={!!google || verified} defaultValue={value?.email ?? google?.email} /></label>
    {!short && <label><span className="label">Perusahaan atau usaha{!company && " (opsional)"}</span><input name="company" className="field" required={company} maxLength={120} autoComplete="organization" defaultValue={value?.company} /></label>}
    {!value && !google && <label className={short ? "" : "sm:col-span-2"}><span className="label">{short ? "Kata sandi (minimal 8 karakter)" : "Buat kata sandi (minimal 8 karakter, untuk masuk dan memantau pesanan)"}</span><input name="password" type="password" className="field" required minLength={8} maxLength={200} autoComplete="new-password" /></label>}
    {later && <p className="text-sm text-ink-muted sm:col-span-2">Alamat lengkap dan titik Google Maps diisi saat menyetujui Final Proof.</p>}
    {!short && !later && <label className="sm:col-span-2"><span className="label">Alamat (opsional, mengisi alamat pengiriman otomatis)</span><textarea name="address" className="field" rows={2} maxLength={500} autoComplete="street-address" defaultValue={value?.address} /></label>}
    <div className="space-y-3 sm:col-span-2">
      <Consent name="consent" checked={!!value}>Saya setuju data ini dipakai untuk pesanan, tagihan, dan kabar status lewat WhatsApp atau email, sesuai pasal Data pribadi di Syarat & Ketentuan.</Consent>
      {!value && <Consent name="terms">Saya sudah membaca dan menyetujui Syarat & Ketentuan dijiwa.merch.</Consent>}
    </div>
  </div>
);

/** Dengan `next`, form ini membuat akun baru lalu membuka halaman itu. */
export function ProfileForm({ value, next, google, verified }: { value: Profile | null; next?: string; google?: Google; verified?: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<{ busy?: boolean; error?: string; saved?: boolean }>({});
  return (
    <form className={next ? "space-y-5" : "card max-w-3xl space-y-5 p-5 sm:p-8"} onChange={() => setState({})} onSubmit={async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      setState({ busy: true });
      try { await saveProfile(form); if (next) return location.assign(next); setState({ saved: true }); router.refresh(); } catch (err) { setState({ error: message(err) }); }
    }}>
      <ProfileFields value={value} short={!!next} google={google} verified={verified} />
      {state.error && <Notice>{state.error}</Notice>}
      {state.saved && <Notice tone="ok">Profil tersimpan.</Notice>}
      <button className={next ? "btn w-full" : "btn"} disabled={state.busy}>{state.busy ? "Menyimpan…" : next ? "Buat akun" : "Simpan profil"}</button>
    </form>
  );
}
