import { Logout, SettingRow } from "@/components/actions";
import { ADMIN_NAV, Shell } from "@/components/ui";
import { query } from "@/lib/db";
import { simulated } from "@/lib/payments";
import { adminPage } from "@/lib/session";

export const metadata = { title: "Pengaturan" };
export default async function Settings() {
  await adminPage();
  const machines = await query<{ technique: string; name: string; daily_capacity: number }>("SELECT * FROM machines ORDER BY name");
  const packs = await query<{ code: string; name: string; hpp: number }>("SELECT * FROM packagings ORDER BY hpp");
  const e = process.env;
  const services: [string, boolean, string][] = [
    ["Pembayaran Midtrans", !!e.MIDTRANS_SERVER_KEY, simulated() ? "Simulasi: pesanan bisa ditandai lunas tanpa uang masuk" : "Belum diatur, pelanggan belum bisa membayar"],
    ["Notifikasi status n8n", !!e.N8N_WEBHOOK_URL, "Belum diatur"], ["Gambar AI Gemini", !!e.GEMINI_API_KEY, "Belum diatur"], ["Gambar AI OpenAI", !!e.OPENAI_API_KEY, "Belum diatur"], ["Konsep dan gambar AI Claude", !!e.ANTHROPIC_API_KEY, "Belum diatur"],
    ["Kata sandi super admin terpisah", !!e.ADMIN_PASSWORD, "Belum diatur, semua staf ops punya akses penuh"],
  ];
  return (
    <Shell title="Pengaturan" nav={ADMIN_NAV} meta="Kapasitas dan harga kemasan langsung berlaku untuk pesanan yang belum dikunci.">
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Kapasitas mesin</h2><ul className="mt-3 divide-y divide-sand-200">{machines.map((m) => <SettingRow key={m.technique} kind="machine" id={m.technique} name={m.name} unit="pcs per hari" value={m.daily_capacity} min={1} max={100_000} />)}</ul></section>
        <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">HPP kemasan</h2><ul className="mt-3 divide-y divide-sand-200">{packs.map((p) => <SettingRow key={p.code} kind="packaging" id={p.code} name={p.name} unit="Rp per paket" value={p.hpp} min={0} max={10_000_000} />)}</ul></section>
        <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">Layanan</h2><p className="mt-1 text-sm text-ink-muted">Diatur di berkas .env server.</p><ul className="mt-3 divide-y divide-sand-200 text-sm">{services.map(([name, on, off]) => <li key={name} className="flex justify-between gap-6 py-3"><span>{name}</span><span className={`text-right font-semibold ${on ? "text-ok" : "text-amber"}`}>{on ? "Aktif" : off}</span></li>)}</ul></section>
        <section className="card space-y-4 p-5"><h2 className="font-serif text-2xl font-semibold">Sesi</h2><p className="text-sm text-ink-muted">Sesi berakhir sendiri setelah 12 jam. Keluar kalau komputer dipakai bersama.</p><Logout ops /></section>
      </div>
    </Shell>
  );
}
