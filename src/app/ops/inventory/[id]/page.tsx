import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { SkuForm, StockForm } from "@/components/admin";
import { BillForm } from "@/components/finance";
import { Notice, ADMIN_NAV, Shell } from "@/components/ui";
import { isUuid } from "@/lib/http";
import { SKU_FIELDS, skuValues, stockMoves } from "@/lib/inventory";
import { catalog } from "@/lib/orders";
import { today } from "@/lib/pricing";
import { adminPage } from "@/lib/session";
import { rupiah, tanggal } from "@/lib/types";

export const metadata = { title: "Detail produk" };
const KIND: Record<string, string> = { IN: "Barang masuk", OUT: "Barang keluar", COUNT: "Hitung fisik", OPEN: "Saldo awal", OFF: "Berhenti dilacak", VOID: "Pembelian batal", ORDER: "Dipakai pesanan" };

export default async function Product({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ copy?: string }> }) {
  await adminPage();
  const { id } = await params, copy = !!(await searchParams).copy;
  const { skus, tax } = await catalog();
  const sku = skus.find((s) => s.id === id);
  if (!isUuid(id) || !sku) notFound();
  const known = (k: "category" | "vendor") => [...new Set(skus.map((s) => s[k]))].filter(Boolean).sort();
  const fields = SKU_FIELDS.map((f) => (f.k === "category" || f.k === "vendor" ? { ...f, suggest: known(f.k) } : f) as typeof f);
  const moves = copy ? [] : await stockMoves(id);
  return (
    <Shell title={copy ? `Duplikat ${sku.name}` : sku.name} nav={ADMIN_NAV} meta={<span className="flex flex-wrap items-center gap-x-4 gap-y-1"><Link href="/ops/inventory" className="font-semibold text-amber underline underline-offset-4">Inventory</Link>{!copy && <><span className="font-mono">{sku.code}</span><Link href={`/ops/inventory/${id}?copy=1`} className="font-semibold text-amber underline underline-offset-4">Duplikat jadi produk baru</Link></>}</span>}>
      {!copy && (
        <section className="card mb-5 p-5 sm:p-7">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3"><h2 className="font-serif text-2xl font-semibold">Stok</h2><p className={`font-serif text-3xl font-semibold lining-nums ${sku.stock !== null && sku.stock < 0 ? "text-bad" : ""}`}>{sku.stock === null ? "Tidak dilacak" : `${sku.stock} pcs`}</p></div>
          <p className="mb-4 max-w-2xl text-sm text-ink-muted">{sku.stock === null ? "Produk ini dianggap selalu tersedia. Untuk mulai melacak, isi jumlah barang yang belum dipakai pesanan mana pun." : "Berkurang otomatis saat DP pesanan masuk, termasuk cadangan reject. Pelanggan tidak bisa memesan melebihi stok."}</p>
          {(sku.avg_cost ?? 0) > sku.base_hpp * 1.05 && <div className="mb-5"><Notice tone="warn">Harga beli rata-rata {rupiah(sku.avg_cost!)} lebih tinggi dari harga dasar {rupiah(sku.base_hpp)}. Perbarui harga dasar supaya margin dan harga jualnya benar.</Notice></div>}
          {sku.stock !== null && <details className="mb-5 rounded-2xl border border-sand-200 bg-sand-50 p-5" open={sku.stock <= sku.min_stock}><summary className="font-semibold">Barang masuk dari vendor</summary><p className="mb-4 mt-2 text-sm text-ink-muted">Stok, harga beli rata-rata (sekarang {rupiah(sku.avg_cost ?? sku.base_hpp)}), dan utang vendor ikut tercatat.</p><BillForm tax={tax} only="STOCK" today={today()} vendors={known("vendor")} sku={{ id, name: sku.name, vendor: sku.vendor, base_hpp: sku.base_hpp }} /></details>}
          <StockForm key={String(sku.stock === null)} id={id} stock={sku.stock} />
          {moves.length > 0 && <div className="mt-5 overflow-x-auto border-t border-sand-200 pt-3"><table className="w-full min-w-lg text-sm"><thead><tr>{["Tanggal", "Perubahan", "Jumlah", "Sisa", "Catatan"].map((h) => <th key={h} className="py-2 pr-4 text-left text-xs font-semibold text-ink-muted">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-sand-200">{moves.map((m) => <tr key={m.id}><td className="whitespace-nowrap py-2 pr-4">{tanggal(new Date(m.created_at).toISOString())}</td><td className="py-2 pr-4">{KIND[m.kind]}</td><td className="py-2 pr-4 font-mono">{m.delta > 0 ? "+" : ""}{m.delta}</td><td className="py-2 pr-4 font-mono">{m.balance}</td><td className="py-2">{m.order_id ? <Link href={`/ops/orders/${m.order_id}`} className="font-mono text-amber underline underline-offset-4">{m.order_number}</Link> : m.note}</td></tr>)}</tbody></table></div>}
        </section>
      )}
      <SkuForm key={String(copy)} sku={sku} fields={fields} initial={skuValues(copy ? { ...sku, name: `${sku.name} (baru)`.slice(0, 120) } : sku)} copy={copy} />
    </Shell>
  );
}
