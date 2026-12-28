"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, copy } from "@/lib/api";
import { PERMS } from "@/lib/roles";
import { Password, useAction } from "./actions";
import { Notice } from "./ui";

type Role = { id: string; code: string | null; name: string; permissions: string[]; members: number };
type Invite = { url: string; name: string };
const values = (f: HTMLFormElement) => Object.fromEntries(new FormData(f));

function InviteLink({ url, name }: Invite) {
  const [done, setDone] = useState(false);
  const say = `Halo ${name}, buka tautan ini untuk membuat kata sandi tim dijiwa.merch Anda (sekali pakai, berlaku 24 jam): ${url}`;
  return (
    <div className="rounded-2xl bg-ok-soft p-4 text-sm"><p className="font-semibold text-ok">Kirim tautan ini ke {name}. Hanya tampil sekali.</p>
      <p className="mt-1 break-all font-mono text-xs">{url}</p>
      <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn-line" onClick={() => copy(url).then(() => setDone(true), () => prompt("Salin tautan ini:", url))}>{done ? "Tersalin" : "Salin tautan"}</button><a className="btn-line" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(say)}`}>Kirim lewat WhatsApp</a></div></div>
  );
}
export function AddMember({ roles }: { roles: { id: string; name: string }[] }) {
  const { busy, error, run } = useAction(), router = useRouter(), [link, setLink] = useState<Invite | null>(null);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget, d = values(f); setLink(null); run(async () => { setLink(await api<Invite>("ops/team", "POST", d)); f.reset(); router.refresh(); }); }}>
      <div className="grid gap-4 md:grid-cols-3">
        <label className="block"><span className="label">Nama</span><input name="name" className="field" required minLength={2} maxLength={120} autoComplete="off" /></label>
        <label className="block"><span className="label">Email</span><input name="email" type="email" className="field" required maxLength={254} autoComplete="off" /></label>
        <label className="block"><span className="label">Peran</span><select name="role_id" className="field" required defaultValue=""><option value="" disabled>Pilih peran</option>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
      </div>
      {error && <Notice>{error}</Notice>}{link && <InviteLink {...link} />}
      <button className="btn" disabled={busy}>{busy ? "Menyimpan…" : "Tambah anggota"}</button>
    </form>
  );
}
export function MemberActions({ m, roles, self }: { m: { id: string; name: string; role_id: string; active: boolean; ready: boolean }; roles: { id: string; name: string }[]; self: boolean }) {
  const { busy, error, run } = useAction(), router = useRouter(), [link, setLink] = useState<Invite | null>(null);
  const send = (d: object) => run(async () => { await api(`ops/team/${m.id}`, "PATCH", d); router.refresh(); });
  if (self) return <span className="text-sm text-ink-soft">Akun Anda</span>;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {m.active && <select key={m.role_id} aria-label={`Peran ${m.name}`} className="field !w-44 !py-2" defaultValue={m.role_id} disabled={busy} onChange={(e) => send({ role_id: e.target.value })}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>}
        {m.active && <button className="text-sm font-semibold text-amber underline underline-offset-4" disabled={busy} onClick={() => run(async () => setLink(await api<Invite>(`ops/team/${m.id}/link`)))}>{m.ready ? "Atur ulang kata sandi" : "Tautan aktivasi"}</button>}
        <button className={`text-sm font-semibold underline underline-offset-4 ${m.active ? "text-bad" : "text-ok"}`} disabled={busy} onClick={() => (!m.active || confirm(`Nonaktifkan ${m.name}? Semua perangkatnya langsung keluar.`)) && send({ active: !m.active })}>{m.active ? "Nonaktifkan" : "Aktifkan lagi"}</button>
      </div>
      {error && <Notice>{error}</Notice>}{link && <InviteLink {...link} />}
    </div>
  );
}
export function SharedLogin({ on }: { on: boolean }) {
  const { busy, error, run } = useAction(), router = useRouter();
  return <div className="space-y-2"><button className="btn-line" disabled={busy} onClick={() => (!on || confirm("Matikan kata sandi bersama? Semua orang yang sedang memakainya langsung keluar.")) && run(async () => { await api("ops/team/shared", "PUT", { on: !on }); router.refresh(); })}>{on ? "Matikan" : "Nyalakan"}</button>{error && <Notice>{error}</Notice>}</div>;
}

const GROUPS = [...new Set(Object.values(PERMS).map(([g]) => g))];
export function RoleForm({ role }: { role?: Role }) {
  const { busy, error, run } = useAction(), router = useRouter(), [saved, setSaved] = useState(false), [on, setOn] = useState<string[]>(role?.permissions ?? []);
  const flip = (p: string, add: boolean) => { setSaved(false); setOn((v) => (add ? [...new Set([...v, p, p.replace(":edit", "")])] : v.filter((x) => x !== p && x !== `${p}:edit`))); };
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget, name = String(new FormData(f).get("name")); run(async () => { await api(role ? `ops/roles/${role.id}` : "ops/roles", role ? "PUT" : "POST", { name, permissions: on }); if (role) setSaved(true); else { f.reset(); setOn([]); } router.refresh(); }); }}>
      <label className="block max-w-sm"><span className="label">Nama peran</span><input name="name" className="field" required minLength={2} maxLength={60} defaultValue={role?.name} onChange={() => setSaved(false)} /></label>
      <div className="grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-3">{GROUPS.map((g) => (
        <fieldset key={g}><legend className="mb-2 text-sm font-semibold">{g}</legend><div className="space-y-2.5">{Object.entries(PERMS).filter(([, v]) => v[0] === g).map(([p, [, label, note]]) => (
          <label key={p} className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-ink" checked={on.includes(p)} onChange={(e) => flip(p, e.target.checked)} /><span>{label}<span className="block text-xs text-ink-soft">{note}</span></span></label>))}</div></fieldset>))}</div>
      {error && <Notice>{error}</Notice>}
      <div className="flex flex-wrap gap-2"><button className="btn" disabled={busy || !on.length}>{busy ? "Menyimpan…" : saved ? "Tersimpan" : role ? "Simpan hak akses" : "Buat peran"}</button>
        {role && !role.code && <button type="button" className="btn-line" disabled={busy} onClick={() => confirm(`Hapus peran ${role.name}?`) && run(async () => { await api(`ops/roles/${role.id}`, "DELETE"); router.refresh(); })}>Hapus peran</button>}</div>
    </form>
  );
}
/** Membuat kata sandi lewat tautan undangan, atau menggantinya setelah masuk. */
export function StaffPassword({ token }: { token?: string }) {
  const { busy, error, run } = useAction(), [done, setDone] = useState(false);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget, d = values(f); setDone(false); run(async () => { if (token) { await api("ops/activate", "POST", { ...d, token }); location.assign("/ops"); } else { await api("ops/account", "PUT", d); f.reset(); setDone(true); } }); }}>
      {!token && <Password name="current" label="Kata sandi sekarang" />}
      <Password name="password" label="Kata sandi baru (minimal 8 karakter)" fresh />
      {error && <Notice>{error}</Notice>}{done && <Notice tone="ok">Kata sandi diganti. Perangkat lain sudah dikeluarkan.</Notice>}
      <button className="btn" disabled={busy}>{busy ? "Menyimpan…" : token ? "Simpan dan masuk" : "Ganti kata sandi"}</button>
    </form>
  );
}
