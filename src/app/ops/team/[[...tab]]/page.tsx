import { notFound } from "next/navigation";
import { AddMember, MemberActions, RoleForm, SharedLogin } from "@/components/team";
import { Shell, Tabs } from "@/components/ui";
import { query } from "@/lib/db";
import { isUuid } from "@/lib/http";
import { type Staff } from "@/lib/roles";
import { staffPage } from "@/lib/session";
import { listLog, listRoles, listStaff } from "@/lib/staff";
import { waktu } from "@/lib/types";

export const metadata = { title: "Tim & peran" };
type Query = Record<string, string | undefined>;
const TABS = [{ href: "/ops/team", label: "Anggota" }, { href: "/ops/team/roles", label: "Peran & akses" }, { href: "/ops/team/activity", label: "Catatan aktivitas" }];
const when = (d: Date) => waktu(new Date(d).toISOString());

async function Members({ me }: { me: Staff }) {
  const [members, roles] = await Promise.all([listStaff(), listRoles()]), shared = roles.find((r) => r.code === "TEAM")!, options = roles.map(({ id, name }) => ({ id, name }));
  return <>
    <section className="card mb-5 p-5 sm:p-7"><h2 className="font-serif text-2xl font-semibold">Tambah anggota</h2><p className="mb-5 mt-1 max-w-2xl text-sm text-ink-muted">Anggota membuat kata sandinya sendiri lewat tautan sekali pakai. Klien tidak ditambahkan di sini; mereka mendaftar sendiri dan ada di menu Pelanggan.</p><AddMember roles={options} /></section>
    {members.length === 0 ? <p className="card p-10 text-center text-sm text-ink-muted">Belum ada anggota. Saat ini semua orang masuk dengan kata sandi bersama, jadi tidak terlihat siapa melakukan apa.</p> : (
      <div className="card overflow-x-auto"><table className="w-full min-w-4xl text-sm">
        <thead className="border-b border-sand-200 bg-sand-50"><tr>{["Anggota", "Status", "Terakhir masuk", "Peran dan tindakan"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-sand-200">{members.map((m) => (
          <tr key={m.id} className="align-top"><td className="td"><strong>{m.name}</strong><span className="block text-ink-muted">{m.email}</span><span className="block text-xs text-ink-soft">{m.role}</span></td>
            <td className={`td whitespace-nowrap font-semibold ${!m.active ? "text-ink-soft" : m.ready ? "text-ok" : "text-amber"}`}>{!m.active ? "Nonaktif" : m.ready ? "Aktif" : "Belum aktivasi"}</td><td className="td whitespace-nowrap">{m.last_login ? when(m.last_login) : "Belum pernah"}</td>
            <td className="td"><MemberActions m={m} roles={options} self={m.id === me.id} /></td></tr>))}</tbody></table></div>)}
    <section className="card mt-5 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-7"><div className="max-w-2xl"><h2 className="font-serif text-2xl font-semibold">Kata sandi bersama</h2><p className="mt-1 text-sm text-ink-muted">{process.env.ADMIN_PASSWORD ? `OPS_PASSWORD di server masuk sebagai peran ${shared.name}. Matikan setelah semua anggota punya akun sendiri.` : "ADMIN_PASSWORD di server masih kosong, jadi OPS_PASSWORD masuk sebagai CEO dan tidak bisa dimatikan dari sini. Isi ADMIN_PASSWORD dulu."} Kata sandi pemilik (ADMIN_PASSWORD) selalu bisa dipakai kalau semua akun CEO terkunci.</p></div>{process.env.ADMIN_PASSWORD && <SharedLogin on={shared.shared} />}</section>
  </>;
}
async function Roles() {
  const [roles, [clients]] = await Promise.all([listRoles(), query<{ n: number }>("SELECT COUNT(*)::int AS n FROM users WHERE password_hash IS NOT NULL")]);
  return <div className="space-y-4">
    <Fixed name="CEO" count={roles.find((r) => r.code === "CEO")!.members} unit="anggota">Super admin. Semua halaman dan tindakan, termasuk mengatur tim, peran, dan melihat catatan aktivitas. Tidak bisa dikurangi atau dihapus.</Fixed>
    {roles.filter((r) => r.code !== "CEO").map((r) => (
      <details key={r.id} className="card p-5 sm:p-7"><summary className="cursor-pointer"><span className="font-serif text-2xl font-semibold">{r.name}</span><span className="ml-3 text-sm text-ink-muted">{r.members} anggota, {r.permissions.length} hak akses{r.shared && ", dipakai kata sandi bersama"}</span></summary><div className="mt-5 border-t border-sand-200 pt-5"><RoleForm key={JSON.stringify(r)} role={r} /></div></details>))}
    <Fixed name="Klien" count={clients!.n} unit="akun">Pelanggan yang mendaftar sendiri. Hanya melihat pesanan, desain, brand kit, dan invoice miliknya, dan tidak pernah bisa membuka halaman tim.</Fixed>
    <details className="card p-5 sm:p-7"><summary className="cursor-pointer font-serif text-2xl font-semibold">Buat peran baru</summary><div className="mt-5 border-t border-sand-200 pt-5"><RoleForm /></div></details>
  </div>;
}
const Fixed = ({ name, count, unit, children }: { name: string; count: number; unit: string; children: React.ReactNode }) => <section className="card p-5 sm:p-7"><h2 className="font-serif text-2xl font-semibold">{name}<span className="ml-3 font-sans text-sm font-normal text-ink-muted">{count} {unit}</span></h2><p className="mt-1 max-w-3xl text-sm text-ink-muted">{children}</p></section>;

async function Activity({ q }: { q: Query }) {
  const who = isUuid(q.staff) ? q.staff : null, [rows, members] = await Promise.all([listLog(who), listStaff()]);
  return <>
    <form className="mb-5 flex flex-wrap gap-2"><select name="staff" aria-label="Anggota" className="field !w-auto" defaultValue={who ?? ""}><option value="">Semua orang</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select><button className="btn-line">Terapkan</button></form>
    {rows.length === 0 ? <p className="card p-10 text-center text-sm text-ink-muted">Belum ada aktivitas.</p> : (
      <div className="card overflow-x-auto"><table className="w-full min-w-3xl text-sm"><thead className="border-b border-sand-200 bg-sand-50"><tr>{["Waktu", "Siapa", "Tindakan", "Objek"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-sand-200">{rows.map((r) => <tr key={r.id}><td className="td whitespace-nowrap">{when(r.created_at)}</td><td className="td font-semibold">{r.actor}</td><td className="td">{r.action}</td><td className="td text-ink-muted">{r.target}</td></tr>)}</tbody></table></div>)}
    <p className="mt-3 text-xs text-ink-soft">200 catatan terbaru. Catatan tidak bisa diubah atau dihapus dari sini.</p>
  </>;
}

export default async function Team({ params, searchParams }: { params: Promise<{ tab?: string[] }>; searchParams: Promise<Query> }) {
  const me = await staffPage("team"), current = ["/ops/team", ...((await params).tab ?? [])].join("/");
  if (!TABS.some((t) => t.href === current)) notFound();
  return (
    <Shell title="Tim & peran" staff={me} meta="Siapa boleh membuka apa, dan siapa melakukan apa. Perubahan langsung berlaku.">
      <Tabs label="Bagian tim" tabs={TABS} current={current} />
      {current === TABS[0]!.href ? <Members me={me} /> : current === TABS[1]!.href ? <Roles /> : <Activity q={await searchParams} />}
    </Shell>
  );
}
