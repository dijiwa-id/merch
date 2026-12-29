import Link from "@/components/Link";
import { Badge, Shell } from "@/components/ui";
import { query } from "@/lib/db";
import { staffPage } from "@/lib/session";
import { STATUSES, STATUS_LABEL, rupiah, tanggal, type Status } from "@/lib/types";

const PICK: readonly Status[] = [...STATUSES, "CANCELLED"];
export const metadata = { title: "Semua pesanan" };
type Row = { id: string; order_number: string; status: Status; total_price: number; qty: number; target_date: string; name: string | null; company: string | null; paid: number };
export default async function AllOrders({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const me = await staffPage("orders");
  const pick = (await searchParams).status;
  const filter = PICK.find((s) => s === pick) ?? null;
  // shortcut: 300 pesanan terbaru per status, tambahkan halaman saat ada status yang isinya lebih banyak.
  const rows = await query<Row>(
    `SELECT o.id, o.order_number, o.status, o.total_price, o.qty, o.target_date, COALESCE(o.contact_name,u.name) AS name, COALESCE(o.contact_company,u.company) AS company,
      (SELECT COALESCE(SUM(amount),0) FROM payments p WHERE p.order_id=o.id AND p.status='PAID') AS paid
     FROM orders o JOIN users u ON u.id=o.user_id WHERE $1::text IS NULL OR o.status=$1 ORDER BY o.created_at DESC LIMIT 300`, [filter]);
  return (
    <Shell title="Semua pesanan" staff={me}>
      <nav aria-label="Saring status" className="mb-4 flex flex-wrap gap-2">{[null, ...PICK].map((s) => <Link key={s ?? "all"} href={s ? `/ops/orders?status=${s}` : "/ops/orders"} aria-current={s === filter ? "page" : undefined} className="rounded-full border border-sand-300 bg-white px-3.5 py-1.5 text-xs font-semibold aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-white">{s ? STATUS_LABEL[s] : "Semua"}</Link>)}</nav>
      {rows.length === 0 ? <p className="card p-10 text-center text-sm text-ink-muted">Tidak ada pesanan di status ini.</p> : (
        <div className="card overflow-x-auto"><table className="w-full min-w-3xl text-sm">
          <thead className="border-b border-sand-200 bg-sand-50"><tr>{["Pesanan", "Pelanggan", "Paket", "Total", "Sudah dibayar", "Tiba sebelum", "Status"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-sand-200">{rows.map((o) => (
            <tr key={o.id}>
              <td className="td font-mono font-semibold"><Link href={`/ops/orders/${o.id}`} className="text-amber underline underline-offset-4">{o.order_number}</Link></td>
              <td className="td">{o.name ?? "Tamu"}{o.company && <span className="block text-ink-muted">{o.company}</span>}</td>
              <td className="td font-mono">{o.qty}</td><td className="td whitespace-nowrap font-mono">{rupiah(o.total_price)}</td><td className="td whitespace-nowrap font-mono">{rupiah(o.paid)}</td>
              <td className="td whitespace-nowrap">{tanggal(o.target_date)}</td><td className="td"><Badge status={o.status} /></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </Shell>
  );
}
