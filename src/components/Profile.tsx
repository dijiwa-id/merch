"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, message } from "@/lib/api";
import type { Profile } from "@/lib/types";
import { Consent } from "./Consent";
import { Notice } from "./ui";

export const saveProfile = (form: HTMLFormElement) => api<Profile>("profile", "PUT", Object.fromEntries(new FormData(form)));

/** `short`: hanya data wajib; perusahaan dan alamat bisa diisi belakangan. */
export const ProfileFields = ({ value, company, short }: { value: Profile | null; company?: boolean; short?: boolean }) => (
  <div className="grid gap-4 sm:grid-cols-2">
    <label><span className="label">Nama lengkap</span><input name="name" className="field" required minLength={2} maxLength={120} autoComplete="name" defaultValue={value?.name} /></label>
    <label><span className="label">Nomor WhatsApp</span><input name="phone" type="tel" className="field" required minLength={9} maxLength={25} autoComplete="tel" placeholder="0812 3456 7890" defaultValue={value?.phone} /></label>
    <label><span className="label">Email</span><input name="email" type="email" className="field" required maxLength={254} autoComplete="email" placeholder="nama@email.com" defaultValue={value?.email} /></label>
    {!short && <label><span className="label">Perusahaan atau usaha{!company && " (opsional)"}</span><input name="company" className="field" required={company} maxLength={120} autoComplete="organization" defaultValue={value?.company} /></label>}
    {!value && <label className={short ? "" : "sm:col-span-2"}><span className="label">{short ? "Kata sandi (minimal 8 karakter)" : "Buat kata sandi (minimal 8 karakter, untuk masuk dan memantau pesanan)"}</span><input name="password" type="password" className="field" required minLength={8} maxLength={200} autoComplete="new-password" /></label>}
    {!short && <label className="sm:col-span-2"><span className="label">Alamat (opsional, mengisi alamat pengiriman otomatis)</span><textarea name="address" className="field" rows={2} maxLength={500} autoComplete="street-address" defaultValue={value?.address} /></label>}
    <div className="space-y-3 sm:col-span-2">
      <Consent name="consent" checked={!!value}>Saya setuju data ini dipakai untuk pesanan, tagihan, dan kabar status lewat WhatsApp atau email, sesuai pasal Data pribadi di Syarat & Ketentuan.</Consent>
      {!value && <Consent name="terms">Saya sudah membaca dan menyetujui Syarat & Ketentuan dijiwa.merch.</Consent>}
    </div>
  </div>
);

/** Dengan `next`, form ini membuat akun baru lalu membuka halaman itu. */
export function ProfileForm({ value, next }: { value: Profile | null; next?: string }) {
  const router = useRouter();
  const [state, setState] = useState<{ busy?: boolean; error?: string; saved?: boolean }>({});
  return (
    <form className={next ? "space-y-5" : "card max-w-3xl space-y-5 p-5 sm:p-8"} onChange={() => setState({})} onSubmit={async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      setState({ busy: true });
      try { await saveProfile(form); if (next) return location.assign(next); setState({ saved: true }); router.refresh(); } catch (err) { setState({ error: message(err) }); }
    }}>
      <ProfileFields value={value} short={!!next} />
      {state.error && <Notice>{state.error}</Notice>}
      {state.saved && <Notice tone="ok">Profil tersimpan.</Notice>}
      <button className={next ? "btn w-full" : "btn"} disabled={state.busy}>{state.busy ? "Menyimpan…" : next ? "Buat akun" : "Simpan profil"}</button>
    </form>
  );
}
