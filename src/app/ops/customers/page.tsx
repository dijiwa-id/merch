import { ResetLink } from "@/components/actions";
import { Shell } from "@/components/ui";
import { query } from "@/lib/db";
import { googleOn } from "@/lib/google";
import { can } from "@/lib/roles";
import { staffPage } from "@/lib/session";
import { rupiah, tanggal, type Profile } from "@/lib/types";

export const metadata = { title: "Pelanggan" };
export default async function Customers() {
  const me = await staffPage("customers");
  // shortcut: 500 pelanggan terbaru tanpa pencarian, tambahkan pencarian saat daftarnya lebih panjang.
  const rows = await query<Profile & { id: string; consent_at: Date; terms_version: string | null; account: boolean; verified: boolean; orders: number; locked: number; paid: number }>(
    `SELECT u.id, u.name, u.phone, u.email, u.company, u.address, u.consent_at, u.terms_version, u.password_hash IS NOT NULL AS account, u.google_sub IS NOT NULL AS verified,
      (SELECT COUNT(*)::int FROM orders o WHERE o.user_id=u.id) AS orders,
      (SELECT COUNT(*)::int FROM orders o WHERE o.user_id=u.id AND o.status NOT IN ('DRAFT','DESIGNING')) AS locked,
      COALESCE((SELECT SUM(p.amount) FROM orders o JOIN payments p ON p.order_id=o.id WHERE o.user_id=u.id AND p.status='PAID'),0)
        + COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.user_id=u.id AND p.order_id IS NULL AND p.status='PAID'),0) AS paid
     FROM users u WHERE u.consent_at IS NOT NULL ORDER BY u.consent_at DESC LIMIT 500`);
  return (
    <Shell title="Pelanggan" staff={me} meta="Semua yang sudah mengisi data diri, termasuk yang belum jadi memesan.">
      {rows.length === 0 ? <p className="card p-10 text-center text-sm text-ink-muted">Belum ada pelanggan.</p> : (
        <div className="card overflow-x-auto"><table className="w-full min-w-3xl text-sm">
          <thead className="border-b border-sand-200 bg-sand-50"><tr>{["Pelanggan", "Kontak", "Alamat", "Pesanan", "Sudah dibayar", "Terdaftar", "Atur ulang kata sandi"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-sand-200">{rows.map((u) => (
            <tr key={u.id}>
              <td className="td"><strong>{u.name}</strong>{u.company && <span className="block text-ink-muted">{u.company}</span>}</td>
              <td className="td"><a className="font-semibold text-amber underline underline-offset-4" href={`https://wa.me/${u.phone.slice(1)}`} target="_blank" rel="noreferrer">{u.phone}</a><a className="block text-ink-muted" href={`mailto:${u.email}`}>{u.email}</a>{u.verified && <span className="block text-xs font-semibold text-ok">Terverifikasi Google</span>}</td>
              <td className="td max-w-60 text-ink-muted">{u.address || "Belum diisi"}</td>
              <td className="td whitespace-nowrap">{u.locked} dikunci, {u.orders - u.locked} draf</td>
              <td className="td whitespace-nowrap font-mono">{rupiah(u.paid)}</td>
              <td className="td whitespace-nowrap">{tanggal(new Date(u.consent_at).toISOString())}{u.terms_version && <span className="block text-xs text-ink-muted">Setuju S&K <span className="font-mono">{u.terms_version}</span></span>}</td>
              <td className="td">{u.account && !(u.verified && googleOn()) && can(me, "customers:edit") && <ResetLink id={u.id} phone={u.phone} name={u.name} />}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </Shell>
  );
}
