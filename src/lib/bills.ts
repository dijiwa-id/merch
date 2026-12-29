import "server-only";
import { randomUUID } from "node:crypto";
import { CATEGORIES, category, taxed, type CategoryId } from "./accounts.ts";
import { query, tx } from "./db.ts";
import { HttpError, date, int, oneOf, text, uuid } from "./http.ts";
import { changeStock } from "./inventory.ts";
import { today } from "./pricing.ts";
import { PPH, ppnOf, type PphKind } from "./tax.ts";
import { getTax, serial } from "./taxes.ts";

export type Bill = { id: string; category: CategoryId; date: string; due_date: string | null; vendor: string; ref: string; note: string; /** Sebelum pajak. */ amount: number; ppn: number; pph: number; pph_kind: PphKind | null; tax_invoice: string | null; period: string | null; /** Yang dibayar ke vendor. */ payable: number; order_id: string | null; order_number: string | null; sku_name: string | null; qty: number | null; paid_on: string | null; void_on: string | null };
export const listBills = (where: "OPEN" | { from: string; to: string }) => query<Bill>(
  `SELECT b.id,b.category,b.date,b.due_date,b.vendor,b.ref,b.note,b.amount,b.ppn,b.pph,b.pph_kind,b.tax_invoice,b.period,b.amount+b.ppn-b.pph AS payable,b.order_id,b.qty,b.paid_on,b.void_on, o.order_number, s.name AS sku_name
   FROM bills b LEFT JOIN orders o ON o.id=b.order_id LEFT JOIN skus s ON s.id=b.sku_id
   WHERE ${where === "OPEN" ? "b.paid_on IS NULL AND b.void_on IS NULL ORDER BY COALESCE(b.due_date,b.date), b.created_at" : "b.date BETWEEN $1 AND $2 ORDER BY b.date DESC, b.created_at DESC"}`, where === "OPEN" ? [] : [where.from, where.to]);

const past = (v: unknown, name: string, min = "2020-01-01") => {
  const d = date(v);
  if (d < min || d > today()) throw new HttpError(400, `${name} harus antara ${min} dan hari ini.`);
  return d;
};

export async function createBill(b: Record<string, unknown>) {
  const kind = oneOf(b.category, Object.keys(CATEGORIES) as CategoryId[], "Kategori"), c = category(kind), at = past(b.date ?? today(), "Tanggal");
  const buying = c.group === "Pengadaan", stock = kind === "STOCK";
  const vendor = text(b.vendor ?? "", 80, "Vendor", buying ? 2 : 0), ref = text(b.ref ?? "", 60, "Nomor nota"), note = text(b.note ?? "", 200, "Keterangan");
  const qty = stock ? int(b.qty, 1, 1_000_000, "Jumlah barang") : null, unit = stock ? int(b.unit_cost, 1, 100_000_000, "Harga beli per pcs") : 0;
  const amount = int(stock ? qty! * unit : b.amount, 1, 100_000_000_000, "Nominal");
  const tax = await getTax(), extra = taxed(c), pph_kind = extra && b.pph ? oneOf(b.pph_kind, Object.keys(PPH) as PphKind[], "Jenis PPh") : null;
  if (b.ppn && !(extra && tax.pkp)) throw new HttpError(409, "PPN masukan hanya bisa dikreditkan oleh PKP. Masukkan PPN ke dalam harganya.");
  if (pph_kind && !tax.withhold) throw new HttpError(409, "Aktifkan pemotongan PPh dulu di Pengaturan, Pajak.");
  // Faktur vendor boleh berbeda beberapa rupiah karena pembulatan per baris.
  const ppn = b.ppn ? int(b.ppn, 1, ppnOf(amount, { ...tax, num: 1, den: 1 }) + 100, "PPN") : 0, pph = pph_kind ? int(b.pph, 1, Math.floor(amount / 2), "Potongan PPh") : 0;
  const tax_invoice = ppn ? serial(b.tax_invoice) : null, period = c.period ? String(b.period ?? "") : null;
  if (ppn && !tax_invoice) throw new HttpError(400, "Isi nomor faktur pajak dari vendor supaya PPN-nya bisa dikreditkan.");
  if (period !== null && (!/^20\d\d-(0[1-9]|1[0-2])$/.test(period) || period > today().slice(0, 7))) throw new HttpError(400, "Pilih masa pajak yang benar.");
  // Kategori dengan lawan akun sendiri (modal, penyusutan) tidak pernah menjadi utang.
  const paid = !!c.contra || b.paid !== false, due = paid ? null : date(b.due_date);
  if (due && due < at) throw new HttpError(400, "Jatuh tempo tidak boleh sebelum tanggal nota.");
  const id = randomUUID();
  await tx(async (t) => {
    let order: string | null = null, sku: string | null = null;
    if (kind === "ORDER") {
      const [o] = await t.query<{ status: string; cost_closed_on: string | null }>("SELECT status, cost_closed_on FROM orders WHERE id=$1 FOR UPDATE", [(order = uuid(b.order_id))]);
      if (!o || ["DRAFT", "DESIGNING", "PROOF_LOCKED"].includes(o.status)) throw new HttpError(409, "Pilih pesanan yang DP-nya sudah masuk.");
      if (o.cost_closed_on) throw new HttpError(409, "Biaya pesanan ini sudah ditutup.");
    }
    if (stock) {
      const [s] = await t.query<{ stock: number | null }>("SELECT stock FROM skus WHERE id=$1 FOR UPDATE", [(sku = uuid(b.sku_id))]);
      if (!s) throw new HttpError(404, "Produk tidak ditemukan.");
      if (s.stock === null) throw new HttpError(409, "Mulai lacak stok produk ini dulu di Inventory (isi hasil hitung fisik).");
    }
    await t.query("INSERT INTO bills (id,category,date,due_date,vendor,ref,note,amount,order_id,sku_id,qty,paid_on,ppn,pph,pph_kind,tax_invoice,period) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)", [id, kind, at, due, vendor, ref, note, amount, order, sku, qty, paid ? at : null, ppn, pph, pph_kind, tax_invoice, period]);
    if (stock) await changeStock(t, sku!, qty!, "IN", [vendor, ref].filter(Boolean).join(", "), { billId: id, cost: unit });
  });
  return { id };
}

export async function updateBill(id: string, b: Record<string, unknown>) {
  const action = oneOf(b.action, ["pay", "void"], "Aksi");
  await tx(async (t) => {
    const [x] = await t.query<{ date: string; paid_on: string | null; void_on: string | null; sku_id: string | null; qty: number; order_id: string | null }>("SELECT date,paid_on,void_on,sku_id,qty,order_id FROM bills WHERE id=$1 FOR UPDATE", [uuid(id)]);
    if (!x) throw new HttpError(404, "Transaksi tidak ditemukan.");
    if (x.void_on) throw new HttpError(409, "Transaksi ini sudah dibatalkan.");
    if (action === "pay") {
      if (x.paid_on) throw new HttpError(409, "Transaksi ini sudah lunas.");
      return t.query("UPDATE bills SET paid_on=$2 WHERE id=$1", [id, past(b.date ?? today(), "Tanggal bayar", x.date)]);
    }
    if (x.order_id && (await t.query("SELECT 1 FROM orders WHERE id=$1 AND cost_closed_on IS NOT NULL FOR UPDATE", [x.order_id])).length) throw new HttpError(409, "Biaya pesanan ini sudah ditutup.");
    if (x.sku_id) {
      const [s] = await t.query<{ stock: number | null }>("SELECT stock FROM skus WHERE id=$1 FOR UPDATE", [x.sku_id]);
      if (s!.stock === null || s!.stock < x.qty) throw new HttpError(409, "Barangnya sudah terpakai, jadi pembelian ini tidak bisa dibatalkan. Catat koreksi stok di Inventory.");
      await changeStock(t, x.sku_id, -x.qty, "VOID", "Pembelian dibatalkan", { billId: id });
    }
    await t.query("UPDATE bills SET void_on=$2 WHERE id=$1", [id, today()]);
  });
}

/** Semua tagihan vendor pesanan ini sudah masuk: sisa di barang dalam proses menjadi selisih biaya produksi. */
export async function closeCost(orderId: string) {
  const [o] = await query("UPDATE orders SET cost_closed_on=$2 WHERE id=$1 AND status IN ('DISPATCHED','DONE','CANCELLED') AND cost_closed_on IS NULL RETURNING id", [uuid(orderId), today()]);
  if (!o) throw new HttpError(409, "Biaya hanya bisa ditutup sekali, setelah pesanan dikirim atau dibatalkan.");
}
