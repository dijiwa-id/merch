import Link from "@/components/Link";
import { Shell } from "@/components/ui";
import { catalog } from "@/lib/orders";
import { quote } from "@/lib/pricing";
import { can } from "@/lib/roles";
import { staffPage } from "@/lib/session";
import { rupiah, thumbOf } from "@/lib/types";

export const metadata = { title: "Inventory" };
const STATES = { "": "Semua status", active: "Dijual", hidden: "Tidak dijual", low: "Stok menipis", untracked: "Stok tidak dilacak", deleted: "Terhapus" };

export default async function Inventory({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await staffPage("inventory");
  const { q = "", category = "", state = "" } = await searchParams;
  const { skus: all } = await catalog(), skus = all.filter((s) => !s.deleted_at);
  const low = (s: (typeof skus)[number]) => s.stock !== null && (s.stock <= s.min_stock || s.stock < s.moq);
  const price = (s: (typeof skus)[number]) => quote([{ sku: s, technique: s.techniques[0]!.code, size: s.sizes[0]!.label }], { code: "", name: "", hpp: 0 }, s.moq);
  const find = String(q).trim().toLowerCase();
  const rows = (state === "deleted" ? all.filter((s) => s.deleted_at) : skus).filter((s) => (!category || s.category === category) && (!find || `${s.name} ${s.code} ${s.category}`.toLowerCase().includes(find))
    && (state === "active" ? s.is_active : state === "hidden" ? !s.is_active : state === "low" ? low(s) : state === "untracked" ? s.stock === null : true));
  const worth = skus.reduce((n, s) => n + Math.max(0, s.stock ?? 0) * (s.avg_cost ?? s.base_hpp), 0);
  return (
    <Shell title="Inventory" staff={me} meta="Satu tempat untuk spesifikasi, vendor, harga dasar, harga publish, stok, dan model 3D semua produk.">
      <dl className="mb-5 grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">{[["Produk dijual", `${skus.filter((s) => s.is_active).length} dari ${skus.length}`], ["Stok dilacak", `${skus.filter((s) => s.stock !== null).length} produk`], ["Stok menipis", String(skus.filter(low).length)], ["Nilai stok (harga beli rata-rata)", rupiah(worth)]].map(([k, v]) => <div key={k} className="card !rounded-3xl p-5"><dt className="text-sm text-ink-muted">{k}</dt><dd className="mt-1 font-serif text-3xl font-semibold lining-nums">{v}</dd></div>)}</dl>
      {can(me, "inventory:edit") && <div className="mb-5"><Link href="/ops/inventory/new" className="btn">Tambah produk</Link></div>}
      <form className="mb-5 grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
        <input name="q" type="search" defaultValue={q} aria-label="Cari produk" placeholder="Cari nama, kode, atau kategori" className="field" />
        <select name="category" defaultValue={category} aria-label="Kategori" className="field"><option value="">Semua kategori</option>{[...new Set(skus.map((s) => s.category))].sort().map((c) => <option key={c}>{c}</option>)}</select>
        <select name="state" defaultValue={state} aria-label="Status" className="field">{Object.entries(STATES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <button className="btn-line">Terapkan</button>
      </form>
      {rows.length === 0 ? <p className="card p-10 text-center text-sm text-ink-muted">Tidak ada produk yang cocok.</p> : (
        <div className="card overflow-x-auto"><table className="w-full min-w-4xl text-sm">
          <thead className="border-b border-sand-200 bg-sand-50"><tr>{["Produk", "Kategori", "Harga dasar", "Harga publish", "Margin", "MOQ", "Stok", "Status"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-sand-200">{rows.map((s) => (
            <tr key={s.id}>
              <td className="td"><Link href={`/ops/inventory/${s.id}`} className="flex items-center gap-3 font-semibold underline-offset-4 hover:underline"><img src={thumbOf(s)} alt="" loading="lazy" className="size-12 shrink-0 rounded-xl bg-sand-100 object-cover" /><span>{s.name}<span className="block font-mono text-xs font-normal text-ink-soft">{s.code}</span></span></Link></td>
              <td className="td">{s.category}</td><td className="td whitespace-nowrap font-mono">{rupiah(s.base_hpp)}{s.vendor && <span className="block font-sans text-xs text-ink-soft">{s.vendor}</span>}</td>
              <td className="td whitespace-nowrap font-mono font-semibold">{rupiah(price(s).perUnit)}{s.publish_price > 0 && "*"}</td><td className="td whitespace-nowrap font-mono">{price(s).marginPct.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%</td><td className="td font-mono">{s.moq}</td>
              <td className={`td whitespace-nowrap ${s.stock === null ? "text-ink-soft" : `font-mono font-semibold ${s.stock < 0 ? "text-bad" : low(s) ? "text-amber" : ""}`}`}>{s.stock === null ? "Tidak dilacak" : `${s.stock} pcs`}</td>
              <td className={`td font-semibold ${s.is_active ? "text-ok" : "text-ink-soft"}`}>{s.deleted_at ? "Terhapus" : s.is_active ? "Dijual" : "Tidak dijual"}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <p className="mt-3 text-xs text-ink-soft">Harga publish dan margin per pcs pada jumlah minimal, termasuk cetak bawaan, belum termasuk kemasan dan PPN. Tanda * berarti ditetapkan sendiri, bukan dihitung dari margin.</p>
    </Shell>
  );
}
