import "server-only";
import { query, tx, type Tx } from "./db.ts";
import { clean, type Field, type Values } from "./fields.ts";
import { GLB_MIME } from "./glb.ts";
import { HttpError, int, oneOf, text, uuid } from "./http.ts";
import { MIN_MARGIN, marginOf, quote, unitsToProduce, volumeCut } from "./pricing.ts";
import { TECHNIQUES, TECHNIQUE_LABEL, rupiah, type Sku } from "./types.ts";

const FIT: [string, string][] = [["0", "Tidak ditawarkan"], ["1", "Kurang cocok"], ["2", "Cocok"], ["3", "Sangat cocok"]];
const HPP = { type: "int", min: 0, max: 100_000_000 } as const;
export const SKU_FIELDS: Field[] = [
  { k: "name", label: "Nama produk", type: "text", min: 2, max: 120 },
  { k: "category", label: "Kategori", type: "text", min: 2, max: 60, help: "Pilih yang sudah ada atau ketik kategori baru." },
  { k: "description", label: "Deskripsi", type: "area", min: 10, max: 400 },
  { k: "image", label: "Foto produk", type: "image", optional: true, help: "Kosongkan untuk memakai render 3D bawaan." },
  { k: "model_file", label: "Model 3D (GLB)", type: "model", help: "Maksimal 20 MB, tanpa kompresi Draco. Satu bidang harus memakai material bernama print dengan UV 0-1: di situlah desain pelanggan dicetak. Material yang namanya diawali base mengikuti warna pilihan pelanggan." },
  { k: "is_active", label: "Dijual di katalog", type: "flag" },
  { k: "tintable", label: "Pelanggan bisa memilih warna produk", type: "flag" },
  { k: "moq", label: "Minimal pesan (pcs)", type: "int", min: 1, max: 10_000 },
  { k: "lead_time_days", label: "Lama produksi (hari)", type: "int", min: 0, max: 180, help: "Di luar antrean mesin dan 2 hari pengiriman." },
  { k: "vendor", label: "Vendor", type: "text", max: 80, help: "Pihak ketiga yang memasok barang ini. Kosongkan kalau dibuat sendiri." },
  { k: "base_hpp", label: "Harga dasar (Rp per pcs)", ...HPP, help: "Harga beli dari vendor, atau biaya bahan kalau dibuat sendiri. Belum termasuk cetak." },
  { k: "publish_price", label: "Harga publish (Rp per pcs)", type: "int", min: 0, max: 100_000_000, help: `Harga ke pelanggan untuk pilihan bawaan pada jumlah minimal, tanpa kemasan dan sebelum PPN. Isi 0 supaya dihitung dari margin. Kalau harga dasar naik sampai margin di bawah ${MIN_MARGIN}%, harga ikut naik otomatis.` },
  { k: "margin_pct", label: "Margin (%)", type: "int", min: MIN_MARGIN, max: 89, help: `Dipakai kalau harga publish 0. Minimal ${MIN_MARGIN}%, turun otomatis untuk pesanan besar.` },
  { k: "reject_buffer_pct", label: "Buffer reject (%)", type: "int", min: 0, max: 20, help: "Dibuat lebih untuk mengganti barang cacat." },
  { k: "min_stock", label: "Batas stok menipis (pcs)", type: "int", min: 0, max: 1_000_000 },
  { k: "techniques", label: "Teknik cetak", type: "list", item: "Teknik", min: 1, max: TECHNIQUES.length, help: "Yang pertama menjadi pilihan bawaan.", of: [
    { k: "code", label: "Teknik", type: "pick", options: TECHNIQUES.map((t) => [t, TECHNIQUE_LABEL[t]]) }, { k: "hpp", label: "HPP cetak (Rp per pcs)", ...HPP }, { k: "setup_fee", label: "Biaya setup (Rp per pesanan)", ...HPP }] },
  { k: "sizes", label: "Ukuran", type: "list", item: "Ukuran", min: 1, max: 12, help: "Yang pertama menjadi pilihan bawaan. Selisih HPP boleh minus.", of: [
    { k: "label", label: "Nama ukuran", type: "text", min: 1, max: 40 }, { k: "hpp", label: "Selisih HPP (Rp per pcs)", type: "int", min: -100_000_000, max: 100_000_000 }] },
  { k: "segments", label: "Kecocokan segmen", type: "group", of: [
    { k: "WEDDING", label: "Pernikahan", type: "pick", options: FIT }, { k: "CORPORATE", label: "Korporat", type: "pick", options: FIT }, { k: "UMKM", label: "UMKM", type: "pick", options: FIT }] },
  { k: "print_area_spec", label: "Area cetak", type: "group", help: "Harus sama dengan area cetak di model 3D. Perbandingan yang berbeda membuat pratinjau 3D melar.", of: [
    { k: "width_mm", label: "Lebar (mm)", type: "int", min: 10, max: 2000 }, { k: "height_mm", label: "Tinggi (mm)", type: "int", min: 10, max: 2000 },
    { k: "bleed_mm", label: "Bleed (mm)", type: "int", min: 0, max: 20 }, { k: "min_dpi", label: "Resolusi (DPI)", type: "int", min: 72, max: 600 },
    { k: "focus_mm", label: "Lebar terlihat dari depan (mm)", type: "int", min: 0, max: 2000, help: "Untuk benda melingkar. Isi 0 kalau datar." }] },
  { k: "surface", label: "Warna area cetak", type: "color", none: "Mengikuti warna produk" },
];

/** Isi form dari baris database, dan sebaliknya di `parse`. */
export const skuValues = (s: Sku): Values => ({ ...Object.fromEntries(SKU_FIELDS.map((f) => [f.k, s[f.k as keyof Sku]])),
  segments: Object.fromEntries(Object.entries(s.segments).map(([k, v]) => [k, String(v)])), print_area_spec: { focus_mm: 0, ...s.print_area_spec } });

function parse(raw: unknown) {
  const v = clean(SKU_FIELDS, raw);
  const twice = (list: string[]) => new Set(list).size !== list.length;
  if (twice(v.techniques.map((t: Values) => t.code))) throw new HttpError(400, "Teknik cetak tidak boleh dobel.");
  if (twice(v.sizes.map((s: Values) => s.label.toLowerCase()))) throw new HttpError(400, "Nama ukuran tidak boleh dobel.");
  if (v.base_hpp + Math.min(...v.techniques.map((t: Values) => t.hpp)) + Math.min(...v.sizes.map((s: Values) => s.hpp)) <= 0) throw new HttpError(400, "Total HPP untuk ukuran termurah harus di atas Rp 0.");
  if (v.publish_price && marginOf(v as Sku) - volumeCut(v.moq) < MIN_MARGIN - 1e-6) {
    const least = quote([{ sku: { ...v, publish_price: 0, margin_pct: 0 } as Sku, technique: v.techniques[0].code, size: v.sizes[0].label }], { code: "", name: "", hpp: 0 }, v.moq).perUnit;
    throw new HttpError(400, `Harga publish terlalu rendah. Minimal ${rupiah(least)} supaya margin tetap ${MIN_MARGIN}%.`);
  }
  const { focus_mm, ...area } = v.print_area_spec;
  if (((Math.max(area.width_mm, area.height_mm) + 2 * area.bleed_mm) / 25.4) * area.min_dpi > 12_000) throw new HttpError(400, "Berkas cetak terlalu besar. Turunkan DPI atau area cetak.");
  return { ...v, segments: Object.fromEntries(Object.entries(v.segments).map(([k, n]) => [k, Number(n)])), print_area_spec: focus_mm ? { ...area, focus_mm } : area } as unknown as Omit<Sku, "id" | "code" | "model" | "stock" | "avg_cost">;
}
/** Berkasnya harus benar-benar model yang sudah lolos pemeriksaan saat diunggah. */
async function checkModel(url: string | null) {
  if (url && !(await query("SELECT 1 FROM files WHERE id=$1 AND mime=$2", [url.split("/").pop(), GLB_MIME])).length) throw new HttpError(400, "Berkas model 3D tidak ditemukan. Unggah ulang.");
}
const COLS = SKU_FIELDS.map((f) => f.k);
const JSON_COLS = ["techniques", "sizes", "segments", "print_area_spec"];
const params = (v: Values) => COLS.map((k) => (JSON_COLS.includes(k) ? JSON.stringify(v[k]) : v[k]));

export async function saveSku(id: string, raw: unknown) {
  const v = parse(raw);
  await checkModel(v.model_file);
  await tx(async (t) => {
    const [old] = await t.query<Sku>("SELECT * FROM skus WHERE id=$1 FOR UPDATE", [uuid(id)]);
    if (!old || old.deleted_at) throw new HttpError(404, "Produk tidak ditemukan atau sudah dihapus.");
    const area = (a: Values) => ["width_mm", "height_mm", "bleed_mm", "min_dpi", "focus_mm"].map((k) => a[k] ?? 0).join();
    if (area(old.print_area_spec) !== area(v.print_area_spec)) {
      const [{ n } = { n: 0 }] = await t.query<{ n: number }>("SELECT COUNT(DISTINCT o.id)::int AS n FROM orders o JOIN order_items i ON i.order_id=o.id WHERE i.sku_id=$1 AND o.status NOT IN ('DRAFT','DESIGNING','DISPATCHED','DONE','CANCELLED')", [id]);
      if (n) throw new HttpError(409, `Area cetak tidak bisa diubah: ${n} pesanan berjalan sudah memakai ukuran lama. Tunggu sampai terkirim, atau duplikat produk ini.`);
    }
    await t.query(`UPDATE skus SET ${COLS.map((k, i) => `${k}=$${i + 2}`).join(",")} WHERE id=$1`, [id, ...params(v)]);
    // Draf ikut data baru: pilihan yang dihapus pindah ke bawaan, dan rev naik supaya proof lama tidak bisa dikunci.
    const draft = "order_id IN (SELECT id FROM orders WHERE status IN ('DRAFT','DESIGNING'))";
    await t.query(`UPDATE orders SET rev=rev+1 WHERE status IN ('DRAFT','DESIGNING') AND id IN (SELECT order_id FROM order_items WHERE sku_id=$1)`, [id]);
    await t.query(`UPDATE order_items SET technique=$2 WHERE sku_id=$1 AND NOT technique = ANY($3) AND ${draft}`, [id, v.techniques[0]!.code, v.techniques.map((x) => x.code)]);
    await t.query(`UPDATE order_items SET size=$2 WHERE sku_id=$1 AND NOT size = ANY($3) AND ${draft}`, [id, v.sizes[0]!.label, v.sizes.map((x) => x.label)]);
  });
}

/** Produk baru memakai model 3D produk asalnya sampai admin mengunggah model sendiri. */
export async function copySku(from: string, code: unknown, raw: unknown, stock: unknown = "") {
  const v = parse(raw), opening = stock === "" || stock == null ? null : int(Number(stock), 0, 1_000_000, "Stok awal"), key = text(code, 32, "Kode", 2);
  await checkModel(v.model_file);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(key)) throw new HttpError(400, "Kode hanya boleh huruf kecil, angka, dan tanda hubung.");
  const [src] = await query<{ model: string }>("SELECT model FROM skus WHERE id=$1", [uuid(from)]);
  if (!src) throw new HttpError(404, "Produk asal tidak ditemukan.");
  return tx(async (t) => {
  const [row] = await t.query<{ id: string }>(`INSERT INTO skus (code,model,${COLS.join(",")}) VALUES ($1,$2,${COLS.map((_, i) => `$${i + 3}`).join(",")}) ON CONFLICT (code) DO NOTHING RETURNING id`, [key, src.model, ...params(v)]);
  if (!row) throw new HttpError(409, `Kode ${key} sudah dipakai, termasuk oleh produk yang sudah dihapus.`);
  if (opening !== null) await changeStock(t, row.id, opening, "OPEN", "Stok awal produk baru");
  return row;
  });
}

/** Menghapus dari inventory dan katalog tanpa menghilangkan riwayat. Stok bernilai harus dikeluarkan dulu supaya neraca tetap benar. */
export async function deleteSku(id: string) {
  return tx(async (t) => {
    const [s] = await t.query<Sku>("SELECT * FROM skus WHERE id=$1 FOR UPDATE", [uuid(id)]);
    if (!s || s.deleted_at) throw new HttpError(404, "Produk tidak ditemukan atau sudah dihapus.");
    if (s.stock) throw new HttpError(409, s.stock > 0 ? `Masih ada stok ${s.stock} pcs. Catat sebagai barang keluar dulu, lalu hapus.` : `Stok masih minus ${-s.stock} pcs. Catat barang masuknya dulu, lalu hapus.`);
    // Draf dinaikkan lebih dulu: menunggu klien yang sedang mengunci proof, supaya pesanannya ikut terhitung di bawah.
    await t.query("UPDATE orders SET rev=rev+1 WHERE status IN ('DRAFT','DESIGNING') AND id IN (SELECT order_id FROM order_items WHERE sku_id=$1)", [id]);
    // Pesanan terkunci yang tidak pernah dibayar berhenti menahan setelah 3 hari; startPayment menolak DP-nya sesudah produk dihapus.
    const [{ n } = { n: 0 }] = await t.query<{ n: number }>(`SELECT COUNT(DISTINCT o.id)::int AS n FROM orders o JOIN order_items i ON i.order_id=o.id WHERE i.sku_id=$1 AND o.status NOT IN ('DRAFT','DESIGNING','DISPATCHED','DONE','CANCELLED')
      AND (o.status<>'PROOF_LOCKED' OR EXISTS (SELECT 1 FROM order_events e WHERE e.order_id=o.id AND e.created_at > NOW() - INTERVAL '3 days') OR EXISTS (SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.status='PENDING' AND p.created_at > NOW() - INTERVAL '1 day'))`, [id]);
    if (n) throw new HttpError(409, `Masih dipakai ${n} pesanan yang berjalan atau baru dikunci klien. Matikan "Dijual di katalog" dulu, lalu hapus setelah semuanya terkirim.`);
    await t.query("UPDATE skus SET deleted_at=NOW(), is_active=FALSE, stock=NULL WHERE id=$1", [id]);
    return s.name;
  });
}
/** Kembali ke inventory, tetapi belum dijual sampai diperiksa lagi. */
export async function restoreSku(id: string) {
  const [s] = await query<{ name: string }>("UPDATE skus SET deleted_at=NULL WHERE id=$1 AND deleted_at IS NOT NULL RETURNING name", [uuid(id)]);
  if (!s) throw new HttpError(404, "Produk terhapus tidak ditemukan.");
  return s.name;
}

export type StockMove = { id: number; delta: number; balance: number; unit_cost: number; kind: string; note: string; order_id: string | null; order_number: string | null; created_at: Date };
export const stockMoves = (id: string) => query<StockMove>("SELECT m.*, o.order_number FROM stock_moves m LEFT JOIN orders o ON o.id=m.order_id WHERE m.sku_id=$1 ORDER BY m.id DESC LIMIT 30", [id]);

const cents = (n: number) => Math.round(n * 100) / 100;
/** Satu-satunya jalur perubahan stok. Nilai persediaan memakai rata-rata bergerak; `cost` = harga beli per pcs untuk barang masuk. */
export async function changeStock(t: Tx, id: string, delta: number, kind: string, note: string, o: { orderId?: string; billId?: string; cost?: number } = {}) {
  const [s] = (await t.query<Pick<Sku, "stock" | "avg_cost" | "base_hpp">>("SELECT stock, avg_cost, base_hpp FROM skus WHERE id=$1 FOR UPDATE", [id])) as [Sku];
  const have = s.stock ?? 0, now = have + delta, old = s.stock === null ? s.base_hpp : (s.avg_cost ?? s.base_hpp);
  const avg = o.cost === undefined ? old : have > 0 ? cents((have * old + delta * o.cost) / now) : o.cost;
  await t.query("UPDATE skus SET stock=$2, avg_cost=$3 WHERE id=$1", [id, now, avg]);
  await t.query("INSERT INTO stock_moves (sku_id,delta,balance,kind,note,order_id,bill_id,unit_cost,value) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)", [id, delta, now, kind, note, o.orderId ?? null, o.billId ?? null, o.cost ?? old, cents(cents(now * avg) - cents(have * old))]);
}
/** Barang masuk dicatat sebagai pembelian di bills.ts, supaya harga beli dan vendornya ikut tersimpan. */
export async function adjustStock(id: string, b: Values) {
  const kind = oneOf(b.kind, ["OUT", "COUNT", "OFF"], "Jenis perubahan");
  await tx(async (t) => {
    const [s] = await t.query<{ stock: number | null }>("SELECT stock FROM skus WHERE id=$1 AND deleted_at IS NULL FOR UPDATE", [uuid(id)]);
    if (!s) throw new HttpError(404, "Produk tidak ditemukan.");
    if (kind === "OFF") {
      if (s.stock) await changeStock(t, id, -s.stock, "OFF", "Berhenti dilacak");
      return t.query("UPDATE skus SET stock=NULL WHERE id=$1", [id]);
    }
    const n = int(b.qty, kind === "COUNT" ? 0 : 1, 1_000_000, "Jumlah"), have = s.stock ?? 0;
    if (kind === "OUT" && n > have) throw new HttpError(409, `Stok hanya ${have} pcs.`);
    return changeStock(t, id, kind === "OUT" ? -n : n - have, s.stock === null ? "OPEN" : kind, text(b.note ?? "", 200, "Catatan"));
  });
}

/** Dipanggil sekali saat DP masuk. Tidak menolak kalau kurang: uangnya sudah diterima, dan stok minus tampil di Ringkasan. */
export async function takeStock(t: Tx, orderId: string) {
  const rows = await t.query<Sku & { qty: number; order_number: string }>(
    "SELECT s.*, o.qty, o.order_number FROM order_items i JOIN orders o ON o.id=i.order_id JOIN skus s ON s.id=i.sku_id WHERE o.id=$1 AND s.stock IS NOT NULL ORDER BY s.id FOR UPDATE OF s", [orderId]);
  for (const s of rows) await changeStock(t, s.id, -unitsToProduce(s, s.qty), "ORDER", "", { orderId });
}
/** Pesanan batal sebelum diproduksi: barang polosnya kembali dengan nilai yang sama seperti saat diambil. */
export async function returnStock(t: Tx, orderId: string) {
  const rows = await t.query<{ sku_id: string; n: number; value: number }>(
    "SELECT m.sku_id, -SUM(m.delta)::int AS n, -SUM(m.value) AS value FROM stock_moves m JOIN skus s ON s.id=m.sku_id WHERE m.order_id=$1 AND s.stock IS NOT NULL GROUP BY m.sku_id HAVING SUM(m.delta)<0 ORDER BY m.sku_id", [orderId]);
  for (const r of rows) await changeStock(t, r.sku_id, r.n, "ORDER", "Pesanan dibatalkan", { orderId, cost: cents(r.value / r.n) });
}
