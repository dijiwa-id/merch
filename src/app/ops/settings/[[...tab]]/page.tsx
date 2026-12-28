import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { SettingRow } from "@/components/actions";
import { ADMIN_NAV, Notice, Shell, Tabs } from "@/components/ui";
import { query } from "@/lib/db";
import { catalog } from "@/lib/orders";
import { adminPage } from "@/lib/session";

export const metadata = { title: "Pengaturan" };
const TABS = [{ href: "/ops/settings", label: "Kapasitas mesin" }, { href: "/ops/settings/packaging", label: "Kemasan" }, { href: "/ops/settings/security", label: "Keamanan & sesi" }];

async function Machines() {
  const [machines, { capacity }] = await Promise.all([query<{ technique: string; name: string; daily_capacity: number }>("SELECT * FROM machines ORDER BY name"), catalog()]);
  return (
    <Panel title="Kapasitas mesin" note="Menentukan tanggal tiba paling cepat. Langsung berlaku untuk pesanan yang belum dikunci.">
      {machines.map((m) => { const wait = capacity[m.technique]!.backlog; return <SettingRow key={m.technique} kind="machine" id={m.technique} name={m.name} unit={`pcs per hari, ${wait ? `antrean ${wait.toLocaleString("id-ID")} paket` : "tanpa antrean"}`} value={m.daily_capacity} min={1} max={100_000} />; })}
    </Panel>
  );
}
async function Packaging() {
  const packs = await query<{ code: string; name: string; hpp: number }>("SELECT * FROM packagings ORDER BY hpp");
  return <Panel title="HPP kemasan" note="Harga jual kemasan dihitung dengan margin 30%. Langsung berlaku untuk pesanan yang belum dikunci.">{packs.map((p) => <SettingRow key={p.code} kind="packaging" id={p.code} name={p.name} unit="Rp per paket" value={p.hpp} min={0} max={10_000_000} />)}</Panel>;
}
const Security = () => (
  <section className="card max-w-3xl space-y-5 p-5 sm:p-7">
    <h2 className="font-serif text-2xl font-semibold">Keamanan & sesi</h2>
    {process.env.ADMIN_PASSWORD ? <Notice tone="ok">Kata sandi super admin terpisah dari kata sandi tim ops.</Notice> : <Notice tone="warn">Kata sandi super admin belum dipisah, jadi semua staf ops punya akses penuh. Isi ADMIN_PASSWORD di berkas .env server, lalu jalankan ulang.</Notice>}
    <p className="text-sm leading-relaxed text-ink-muted">Sesi berakhir sendiri setelah 12 jam. Keluar kalau komputer dipakai bersama. Kunci pembayaran dan AI diatur di <Link href="/ops/services" className="font-semibold text-amber underline underline-offset-4">Layanan</Link>.</p>
  </section>
);
const Panel = ({ title, note, children }: { title: string; note: string; children: React.ReactNode }) => (
  <section className="card max-w-3xl p-5 sm:p-7"><h2 className="font-serif text-2xl font-semibold">{title}</h2><p className="mt-1 text-sm text-ink-muted">{note}</p><ul className="mt-4 divide-y divide-sand-200 border-t border-sand-200">{children}</ul></section>
);

export default async function Settings({ params }: { params: Promise<{ tab?: string[] }> }) {
  await adminPage();
  const current = ["/ops/settings", ...((await params).tab ?? [])].join("/");
  if (!TABS.some((t) => t.href === current)) notFound();
  return (
    <Shell title="Pengaturan" nav={ADMIN_NAV}>
      <Tabs label="Bagian pengaturan" tabs={TABS} current={current} />
      {current === TABS[0]!.href ? <Machines /> : current === TABS[1]!.href ? <Packaging /> : <Security />}
    </Shell>
  );
}
