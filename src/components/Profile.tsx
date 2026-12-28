"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, message } from "@/lib/api";
import type { Profile } from "@/lib/types";
import { Notice } from "./ui";

export const saveProfile = (form: HTMLFormElement) => api<Profile>("profile", "PUT", Object.fromEntries(new FormData(form)));

export const ProfileFields = ({ value, company }: { value: Profile | null; company?: boolean }) => (
  <div className="grid gap-4 sm:grid-cols-2">
    <label><span className="label">Nama lengkap</span><input name="name" className="field" required minLength={2} maxLength={120} autoComplete="name" defaultValue={value?.name} /></label>
    <label><span className="label">Nomor WhatsApp</span><input name="phone" type="tel" className="field" required minLength={9} maxLength={25} autoComplete="tel" placeholder="0812 3456 7890" defaultValue={value?.phone} /></label>
    <label><span className="label">Email</span><input name="email" type="email" className="field" required maxLength={254} autoComplete="email" placeholder="nama@email.com" defaultValue={value?.email} /></label>
    <label><span className="label">Perusahaan atau usaha{!company && " (opsional)"}</span><input name="company" className="field" required={company} maxLength={120} autoComplete="organization" defaultValue={value?.company} /></label>
    {!value && <label className="sm:col-span-2"><span className="label">Buat kata sandi (minimal 8 karakter, untuk masuk dan memantau pesanan)</span><input name="password" type="password" className="field" required minLength={8} maxLength={200} autoComplete="new-password" /></label>}
    <label className="sm:col-span-2"><span className="label">Alamat (opsional, mengisi alamat pengiriman otomatis)</span><textarea name="address" className="field" rows={2} maxLength={500} autoComplete="street-address" defaultValue={value?.address} /></label>
    <label className="flex gap-3 text-sm leading-relaxed sm:col-span-2"><input type="checkbox" name="consent" value="yes" required defaultChecked={!!value} className="mt-0.5 size-5 shrink-0 accent-ink" /><span>Saya setuju data ini dipakai untuk pesanan, tagihan, dan kabar status lewat WhatsApp atau email.</span></label>
  </div>
);

export function ProfileForm({ value }: { value: Profile | null }) {
  const router = useRouter();
  const [state, setState] = useState<{ busy?: boolean; error?: string; saved?: boolean }>({});
  return (
    <form className="card max-w-3xl space-y-5 p-5 sm:p-8" onChange={() => setState({})} onSubmit={async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      setState({ busy: true });
      try { await saveProfile(form); setState({ saved: true }); router.refresh(); } catch (err) { setState({ error: message(err) }); }
    }}>
      <ProfileFields value={value} />
      {state.error && <Notice>{state.error}</Notice>}
      {state.saved && <Notice tone="ok">Profil tersimpan.</Notice>}
      <button className="btn" disabled={state.busy}>{state.busy ? "Menyimpan…" : "Simpan profil"}</button>
    </form>
  );
}
