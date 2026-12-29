import "server-only";
import { followOrder, planOrder } from "./tasks.ts";
import { randomUUID } from "node:crypto";
import { cache } from "react";
import { suited } from "./concepts.ts";
import { query, tx, type Tx } from "./db.ts";
import { HttpError, date, design as parseDesign, int, oneOf, text, uuid } from "./http.ts";
import { returnStock, takeStock } from "./inventory.ts";
import { cancelCost, type Legal } from "./legal.ts";
import { PASS_SCORE, adapt, preflight } from "./preflight.ts";
import { addDays, earliestDate, inStock, quote, today, unitsToProduce, type Capacity, type Line } from "./pricing.ts";
import { getTax, savedTax } from "./taxes.ts";
import { addressLine, type Shipping } from "./shipping.ts";
import { STATUSES, isEditable, type Design, type Order, type Packaging, type PublicSku, type Receipt, type Sku, type Status, type Technique } from "./types.ts";

export const publicSku = ({ base_hpp: _b, margin_pct: _m, publish_price: _p, vendor: _v, avg_cost: _a, reject_buffer_pct: _r, stock: _s, min_stock: _n, deleted_at: _d, techniques, sizes, ...s }: Sku): PublicSku =>
  ({ ...s, soldOut: !inStock({ ...s, reject_buffer_pct: _r, stock: _s } as Sku, s.moq), techniques: techniques.map((t) => t.code), sizes: sizes.map((x) => x.label) });

/** Sekali per halaman, walau dipanggil beberapa bagian. */
export const catalog = cache(async (t: Tx = { query }) => {
  const skus = await t.query<Sku>("SELECT * FROM skus ORDER BY name");
  const packagings = await t.query<Packaging>("SELECT * FROM packagings ORDER BY hpp");
  const load = await t.query<{ technique: Technique; daily_capacity: number; backlog: number }>(
    `SELECT m.technique, m.daily_capacity, COALESCE(SUM(o.qty),0)::int AS backlog FROM machines m
     LEFT JOIN (SELECT i.technique, o.qty FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.status IN ('DP_PAID','PREFLIGHT','PRODUCTION')) o ON o.technique=m.technique
     GROUP BY m.technique, m.daily_capacity`);
  const capacity: Capacity = Object.fromEntries(load.map((r) => [r.technique, { daily: r.daily_capacity, backlog: r.backlog }]));
  return { skus, packagings, capacity, tax: await getTax(t) };
});
type Catalog = Awaited<ReturnType<typeof catalog>>;

const ORDER = `SELECT o.id, o.order_number, o.user_id, o.segment, o.target_date, o.total_budget, o.total_price, o.ppn, o.tax, o.qty, o.packaging, o.status, o.rev, o.tracking_number, o.created_at,
  (SELECT json_agg(json_build_object('id',i.id,'sku_id',i.sku_id,'technique',i.technique,'size',i.size,'design',i.design) ORDER BY i.position) FROM order_items i WHERE i.order_id=o.id) AS items
  FROM orders o`;

const hydrate = (row: any, skus: Sku[]): Order => ({
  ...row,
  created_at: new Date(row.created_at).toISOString(),
  items: row.items.map(({ sku_id, ...i }: any) => ({ ...i, sku: publicSku(skus.find((s) => s.id === sku_id)!) })),
});

/** UUID pesanan berfungsi sebagai tautan lacak: siapa pun yang memegangnya bisa melihat, hanya pemilik sesi yang bisa mengubah. */
export async function getOrder(id: string, t: Tx = { query }, cat?: Catalog) {
  const [row] = await t.query(`${ORDER} WHERE o.id=$1`, [uuid(id)]);
  if (!row) throw new HttpError(404, "Pesanan tidak ditemukan.");
  return hydrate(row, (cat ?? (await catalog(t))).skus);
}
/** Untuk halaman: `null` bila pesanannya tidak ada. Gangguan database tetap menjadi galat, bukan "tidak ditemukan". */
export const findOrder = (id: string) => getOrder(id).catch((e) => { if (e instanceof HttpError) return null; throw e; });
export async function listOrders(where: { userId: string } | { statuses: Status[] } | { id: string }) {
  const { skus } = await catalog();
  const rows = "userId" in where
    ? await query(`${ORDER} WHERE o.user_id=$1 ORDER BY o.created_at DESC`, [where.userId])
    : "id" in where ? await query(`${ORDER} WHERE o.id=$1`, [where.id])
    : await query(`${ORDER} WHERE o.status = ANY($1) ORDER BY o.target_date, o.created_at`, [where.statuses]);
  return rows.map((r) => hydrate(r, skus));
}
async function lockOwned(t: Tx, id: string, userId: string) {
  const [o] = await t.query<{ status: Status; rev: number }>("SELECT status, rev FROM orders WHERE id=$1 AND user_id=$2 FOR UPDATE", [uuid(id), userId]);
  if (!o) throw new HttpError(404, "Pesanan tidak ditemukan.");
  return o;
}

/** Pesanan lama bisa memakai teknik atau ukuran yang sudah dihapus dari produk; hitungan baru memakai pilihan bawaannya. */
const itemLines = (o: Order, cat: Catalog): Line[] => o.items.map((i) => {
  const sku = cat.skus.find((s) => s.id === i.sku.id)!;
  return { sku, technique: (sku.techniques.find((t) => t.code === i.technique) ?? sku.techniques[0]!).code, size: (sku.sizes.find((s) => s.label === i.size) ?? sku.sizes[0]!).label };
});

const costOf = (o: Order, cat: Catalog) => quote(itemLines(o, cat), cat.packagings.find((p) => p.code === o.packaging)!, o.qty).cost;

function assess(o: Order, cat: Catalog) {
  const lines = itemLines(o, cat);
  const q = quote(lines, cat.packagings.find((p) => p.code === o.packaging)!, o.qty, cat.tax);
  const { total, ppn } = isEditable(o.status) ? q : { total: o.total_price, ppn: o.ppn };
  return {
    total, ppn, perUnit: total / o.qty, earliest: earliestDate(lines, o.qty, cat.capacity),
    checks: o.items.map((i) => ({ itemId: i.id, ...preflight(i.design, i.sku.print_area_spec, i.technique, i.sku.surface) })),
  };
}
/** Bentuk pesanan untuk Studio: harga, tanggal, dan skor selalu dihitung server. */
export async function orderView(id: string) {
  const cat = await catalog();
  const order = await getOrder(id, undefined, cat);
  return { order, ...assess(order, cat) };
}
export type OrderView = Awaited<ReturnType<typeof orderView>>;

function checkLines(lines: Line[], qty: number) {
  for (const { sku } of lines) {
    if (!sku.is_active) throw new HttpError(409, `${sku.name} sedang tidak tersedia.`);
    if (qty < sku.moq) throw new HttpError(409, `${sku.name} minimal ${sku.moq} pcs.`);
    if (!inStock(sku, qty)) throw new HttpError(409, `Stok ${sku.name} tidak cukup untuk ${qty} pcs. Kurangi jumlah atau pilih produk lain.`);
  }
}

type NewOrder = { segment: string; budget: number; qty: number; targetDate: string; packaging: string; items: { sku: Sku; technique: Technique; size: string; design: Design }[] };

export async function createOrder(userId: string, n: NewOrder) {
  return tx(async (t) => {
    const cat = await catalog(t);
    const pack = cat.packagings.find((p) => p.code === n.packaging);
    if (!pack) throw new HttpError(400, "Kemasan tidak valid.");
    checkLines(n.items, n.qty);
    const { total } = quote(n.items, pack, n.qty, cat.tax);
    const [seq] = await t.query<{ n: string }>("SELECT nextval('order_seq') AS n");
    const id = randomUUID();
    const number = `DJW-${today().slice(0, 4)}-${String(seq!.n).padStart(4, "0")}`;
    await t.query(
      "INSERT INTO orders (id,order_number,user_id,segment,target_date,total_budget,total_price,qty,packaging) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
      [id, number, userId, n.segment, n.targetDate, n.budget, total, n.qty, n.packaging]);
    for (const [i, it] of n.items.entries())
      await t.query("INSERT INTO order_items VALUES ($1,$2,$3,$4,$5,$6,$7)", [randomUUID(), id, i, it.sku.id, it.technique, it.size, JSON.stringify(it.design)]);
    await t.query("INSERT INTO order_events (order_id,status) VALUES ($1,'DRAFT')", [id]);
    return id;
  });
}

async function resolveDesign(raw: unknown): Promise<Design> {
  const { logoId, ...d } = parseDesign(raw);
  if (!logoId) return { ...d, logo: null };
  const [f] = await query<NonNullable<Design["logo"]>>("SELECT id,width,height, ai_images.file_id IS NOT NULL AS ai, technique FROM files LEFT JOIN ai_images ON file_id=files.id WHERE files.id=$1 AND mime LIKE 'image/%'", [logoId]);
  if (!f) throw new HttpError(400, "Logo tidak ditemukan. Unggah ulang.");
  return { ...d, logo: f };
}

export async function patchOrder(id: string, userId: string, b: Record<string, any>) {
  const designs = new Map<string, Design>();
  for (const i of Array.isArray(b.items) ? b.items : []) if (i?.design) designs.set(uuid(i.id), await resolveDesign(i.design));
  await tx(async (t) => {
    const row = await lockOwned(t, id, userId);
    if (!isEditable(row.status)) throw new HttpError(409, "Desain sudah terkunci dan tidak bisa diubah.");
    const cat = await catalog(t);
    const o = await getOrder(id, t, cat);
    if (b.qty !== undefined) o.qty = int(b.qty, 1, 20_000, "Kuantitas");
    if (b.budget !== undefined) o.total_budget = int(b.budget, 500_000, 2_000_000_000, "Budget");
    if (b.targetDate !== undefined) o.target_date = date(b.targetDate);
    if (b.packaging !== undefined) o.packaging = oneOf(b.packaging, cat.packagings.map((p) => p.code), "Kemasan");
    for (const p of Array.isArray(b.items) ? b.items : []) {
      const it = o.items.find((i) => i.id === p?.id);
      if (!it) throw new HttpError(400, "Item tidak ditemukan.");
      if (p.sku !== undefined && p.sku !== it.sku.code) {
        const sku = cat.skus.find((s) => s.code === p.sku);
        if (!sku) throw new HttpError(400, "Produk tidak ditemukan.");
        Object.assign(it, { sku: publicSku(sku), technique: sku.techniques[0]!.code, size: sku.sizes[0]!.label });
        it.design = adapt({ ...it.design, layout: suited(it.design.layout, sku.model) }, sku.print_area_spec, it.technique, sku.surface);
      }
      if (p.technique !== undefined) it.technique = oneOf(p.technique, it.sku.techniques, "Teknik");
      if (p.size !== undefined) it.size = oneOf(p.size, it.sku.sizes, "Ukuran");
      if (p.design) it.design = designs.get(p.id)!;
      await t.query("UPDATE order_items SET sku_id=$2, technique=$3, size=$4, design=$5 WHERE id=$1", [it.id, it.sku.id, it.technique, it.size, JSON.stringify(it.design)]);
    }
    const lines = itemLines(o, cat);
    checkLines(lines, o.qty);
    const { total } = quote(lines, cat.packagings.find((p) => p.code === o.packaging)!, o.qty, cat.tax);
    await t.query("UPDATE orders SET qty=$2,total_budget=$3,target_date=$4,packaging=$5,total_price=$6,status='DESIGNING',rev=rev+1 WHERE id=$1",
      [id, o.qty, o.total_budget, o.target_date, o.packaging, total]);
    if (row.status === "DRAFT") await t.query("INSERT INTO order_events (order_id,status) VALUES ($1,'DESIGNING')", [id]);
  });
  return orderView(id);
}

/** Sebelum menagih DP: stok dan antrean mesin bisa berubah sejak proof dikunci. */
export async function checkPayable(id: string) {
  const cat = await catalog(), o = await getOrder(id, undefined, cat), lines = itemLines(o, cat), earliest = earliestDate(lines, o.qty, cat.capacity);
  if (lines.some((l) => l.sku.deleted_at)) throw new HttpError(409, "Salah satu produk di pesanan ini sudah tidak tersedia. Hubungi kami untuk pilihan penggantinya.");
  for (const { sku } of lines) if (!inStock(sku, o.qty)) throw new HttpError(409, `Stok ${sku.name} tidak lagi cukup untuk ${o.qty} pcs. Hubungi kami untuk pilihan penggantinya.`);
  if (earliest > o.target_date) throw new HttpError(409, `Tanggal tiba pesanan ini sudah tidak bisa dikejar. Paling cepat ${earliest}. Pemesan bisa memakai tombol Pesan ulang untuk memilih tanggal baru.`, { earliest });
}

/** Salinan persetujuan pelanggan, disimpan utuh supaya tidak ikut berubah saat ketentuan diedit di CMS. */
export type Agreed = { by: string; version: string; items: { title: string; text: string }[]; statements: string[]; /** Syarat & Ketentuan saat itu; kosong di pesanan lama. */ legal?: Legal };
export type ProofInput = { rev: number; /** Total yang dilihat pelanggan. */ total: number; contact: { name: string; phone: string; ship: Shipping; npwp: string | null }; terms: Agreed; files: { itemId: string; mockup: string; print: string }[] };

export async function lockProof(id: string, userId: string, p: ProofInput) {
  await tx(async (t) => {
    const row = await lockOwned(t, id, userId);
    if (!isEditable(row.status)) throw new HttpError(409, "Final Proof sudah dikunci.");
    if (row.rev !== p.rev) throw new HttpError(409, "Desain berubah sejak halaman ini dibuka. Muat ulang lalu periksa lagi.");
    const cat = await catalog(t);
    const o = await getOrder(id, t, cat);
    const { total, ppn, earliest, checks } = assess(o, cat);
    if (p.total !== total) throw new HttpError(409, "Harga atau pajak berubah sejak halaman ini dibuka. Muat ulang lalu periksa totalnya lagi.");
    checkLines(itemLines(o, cat), o.qty);
    if (total > o.total_budget) throw new HttpError(409, "Total melebihi budget. Sesuaikan di Studio dulu.");
    if (earliest > o.target_date) throw new HttpError(409, `Antrean mesin sudah penuh untuk tanggal itu. Tanggal paling cepat ${earliest}.`, { earliest });
    if (o.items.some((i) => !i.design.main.trim() && !i.design.logo)) throw new HttpError(409, "Masih ada produk tanpa teks atau logo.");
    for (const it of o.items) {
      const f = p.files.find((x) => x.itemId === it.id);
      const c = checks.find((x) => x.itemId === it.id)!;
      if (!f) throw new HttpError(400, "Berkas proof belum lengkap.");
      await t.query(
        `INSERT INTO design_proofs (id,order_id,item_id,prompt_context,mockup_url,print_file_url,qa_score,qa_flags,spelling_approved,is_locked)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE,TRUE)`,
        [randomUUID(), id, it.id, JSON.stringify({ sku: it.sku.code, technique: it.technique, size: it.size, design: it.design }), `/api/v1/files/${f.mockup}`, `/api/v1/files/${f.print}`, c.score, JSON.stringify(c.flags)]);
    }
    await t.query("UPDATE orders SET status='PROOF_LOCKED', total_price=$2, total_cost=$8, ppn=$9, tax=$10, contact_npwp=$11, contact_name=$3, contact_phone=$4, shipping_address=$5, shipping_map=$12, terms=$7, contact_email=(SELECT email FROM users WHERE id=$6), contact_company=(SELECT company FROM users WHERE id=$6) WHERE id=$1", [id, total, p.contact.name, p.contact.phone, addressLine(p.contact.ship), userId, JSON.stringify(p.terms), costOf(o, cat), ppn, (await savedTax(t)) && JSON.stringify(cat.tax), p.contact.npwp, p.contact.ship.map]);
    await t.query("UPDATE users SET shipping=$2, address=$3 WHERE id=$1", [userId, JSON.stringify(p.contact.ship), addressLine(p.contact.ship)]);
    await t.query("INSERT INTO order_events (order_id,status) VALUES ($1,'PROOF_LOCKED')", [id]);
  });
}

/** Alamat pengiriman terakhir. Kalau alamat di profil sudah diganti, hanya alamat baru itu yang dipakai. */
export async function lastShipping(userId: string): Promise<Partial<Shipping>> {
  const [u] = await query<{ shipping: Shipping | null; address: string | null }>("SELECT shipping, address FROM users WHERE id=$1", [userId]);
  return u?.shipping && addressLine(u.shipping) === u.address ? u.shipping : { street: (u?.address ?? "").slice(0, 200) };
}

/** Biaya standar untuk pesanan yang dikunci sebelum biaya mulai dibekukan, dihitung dari harga dasar sekarang. */
export async function fillCosts() {
  const rows = await query<{ id: string }>("SELECT id FROM orders WHERE total_cost IS NULL AND status NOT IN ('DRAFT','DESIGNING') AND EXISTS (SELECT 1 FROM order_items WHERE order_id=orders.id)");
  if (!rows.length) return;
  const cat = await catalog();
  for (const { id } of rows) await query("UPDATE orders SET total_cost=$2 WHERE id=$1 AND total_cost IS NULL", [id, costOf(await getOrder(id, undefined, cat), cat)]);
}

export async function reorder(id: string, userId: string) {
  const cat = await catalog();
  const src = await getOrder(id, undefined, cat);
  if (src.user_id !== userId) throw new HttpError(404, "Pesanan tidak ditemukan.");
  const lines = itemLines(src, cat);
  const { total } = quote(lines, cat.packagings.find((p) => p.code === src.packaging)!, src.qty, cat.tax);
  return createOrder(userId, {
    segment: src.segment, qty: src.qty, packaging: src.packaging, budget: Math.max(src.total_budget, total),
    targetDate: addDays(earliestDate(lines, src.qty, cat.capacity), 7),
    items: src.items.map((i, n) => ({ ...lines[n]!, design: i.design })),
  });
}

/** Satu-satunya jalur perpindahan status setelah proof dikunci. `false` berarti status sudah berubah lebih dulu. */
export async function move(t: Tx, id: string, from: Status, to: Status, note: string | null = null, fileId: string | null = null, by: string | null = null) {
  const rows = await t.query("UPDATE orders SET status=$3 WHERE id=$1 AND status=$2 RETURNING id", [id, from, to]);
  if (!rows.length) return false;
  await t.query("INSERT INTO order_events (order_id,status,note,file_id,actor) VALUES ($1,$2,$3,$4,$5)", [id, to, note, fileId, by]);
  if (to === "DP_PAID") { await takeStock(t, id); await planOrder(t, id); } else await followOrder(t, id, to);
  return true;
}

export const OPS_NEXT: Partial<Record<Status, Status>> = { DP_PAID: "PREFLIGHT", PREFLIGHT: "PRODUCTION", PRODUCTION: "QC_APPROVED", FINAL_PAID: "DISPATCHED", DISPATCHED: "DONE" };

export async function opsAdvance(id: string, b: { to: unknown; note?: unknown; tracking?: unknown; fileId?: string | null; by?: string }) {
  return tx(async (t) => {
    const [o] = await t.query<{ status: Status }>("SELECT status FROM orders WHERE id=$1 FOR UPDATE", [uuid(id)]);
    if (!o) throw new HttpError(404, "Pesanan tidak ditemukan.");
    const to = OPS_NEXT[o.status];
    if (!to || to !== b.to) throw new HttpError(409, "Status pesanan sudah berubah. Muat ulang halaman.");
    const note = text(b.note ?? "", 300, "Catatan");
    if (to === "PRODUCTION") {
      const [low] = await t.query("SELECT 1 FROM design_proofs WHERE order_id=$1 AND is_locked AND qa_score < $2 LIMIT 1", [id, PASS_SCORE]);
      if (low && note.length < 5) throw new HttpError(409, "Skor QA di bawah 80. Tulis alasan override sebelum lanjut.");
    }
    if (to === "QC_APPROVED" && !b.fileId) throw new HttpError(400, "Unggah minimal satu foto QC.");
    if (to === "DISPATCHED") await t.query("UPDATE orders SET tracking_number=$2 WHERE id=$1", [id, text(b.tracking, 80, "Nomor resi", 4)]);
    await move(t, id, o.status, to, note || null, b.fileId ?? null, b.by ?? null);
    return to;
  });
}

const PAID = "(SELECT COALESCE(SUM(amount),0) FROM payments p WHERE p.order_id=o.id AND p.status='PAID')";
export const canCancel = (s: Status) => STATUSES.indexOf(s) >= STATUSES.indexOf("PROOF_LOCKED") && STATUSES.indexOf(s) < STATUSES.indexOf("DISPATCHED");
/** `max` = biaya paling banyak menurut ketentuan yang disetujui pelanggan; pesanan tanpa ketentuan tertulis dikembalikan penuh. */
export async function cancelOf(id: string, t: Tx = { query }) {
  const [o] = await t.query<{ status: Status; total_price: number; terms: Agreed | null; paid: number; fee: number | null; refunded_on: string | null }>(`SELECT o.status, o.total_price, o.terms, o.cancel_fee AS fee, o.refunded_on, ${PAID} AS paid FROM orders o WHERE o.id=$1`, [uuid(id)]);
  if (!o) throw new HttpError(404, "Pesanan tidak ditemukan.");
  const fees = o.terms?.legal?.fees;
  return { status: o.status, paid: o.paid, max: (fees && cancelCost(fees, o.status, o.total_price, o.paid)?.fee) ?? 0, fee: o.fee, refund: o.paid - (o.fee ?? 0), refunded_on: o.refunded_on };
}
/** Membatalkan sebelum barang dikirim. Uang yang telanjur masuk sesudahnya tercatat EXTRA dan dikembalikan penuh. */
export async function cancelOrder(id: string, b: { status: unknown; fee: unknown; note: unknown; by?: string }) {
  const note = text(b.note, 300, "Alasan", 5);
  await tx(async (t) => {
    await t.query("SELECT 1 FROM orders WHERE id=$1 FOR UPDATE", [uuid(id)]);
    const c = await cancelOf(id, t);
    if (!canCancel(c.status)) throw new HttpError(409, "Pesanan hanya bisa dibatalkan setelah proof dikunci dan sebelum barang dikirim.");
    if (c.status !== b.status) throw new HttpError(409, "Status pesanan sudah berubah. Muat ulang halaman, lalu periksa lagi biayanya.");
    const fee = int(b.fee, 0, c.max, "Biaya pembatalan");
    // Tanpa DP belum ada biaya produksi, jadi tidak ada yang perlu ditutup belakangan.
    await t.query("UPDATE orders SET cancel_fee=$2, cost_closed_on=$3 WHERE id=$1", [id, fee, c.status === "PROOF_LOCKED" ? today() : null]);
    if (c.status === "DP_PAID" || c.status === "PREFLIGHT") await returnStock(t, id);
    await move(t, id, c.status, "CANCELLED", note, null, b.by ?? null);
  });
}
export type Refund = { id: string; order_number: string; contact_name: string; contact_phone: string; amount: number };
/** Pesanan batal yang uangnya belum dikembalikan. */
export const refundsDue = () => query<Refund>(`SELECT * FROM (SELECT o.id, o.order_number, o.contact_name, o.contact_phone, ${PAID}-o.cancel_fee AS amount FROM orders o WHERE o.status='CANCELLED' AND o.refunded_on IS NULL) x WHERE amount>0 ORDER BY order_number`);
export async function markRefunded(id: string) {
  const rows = await query(`UPDATE orders o SET refunded_on=$2 WHERE o.id=$1 AND o.status='CANCELLED' AND o.refunded_on IS NULL AND ${PAID}>o.cancel_fee RETURNING o.id`, [uuid(id), today()]);
  if (!rows.length) throw new HttpError(409, "Tidak ada pengembalian yang menunggu untuk pesanan ini.");
}

/** Penerimaan bisa dikonfirmasi sekali, sejak barang dikirim, juga kalau tim lebih dulu menandainya selesai. */
export async function openReceipt(id: string, userId: string, t: Tx = { query }) {
  const [o] = await t.query<{ status: Status; done: boolean }>("SELECT status, receipt IS NOT NULL AS done FROM orders WHERE id=$1 AND user_id=$2", [uuid(id), userId]);
  if (!o) throw new HttpError(404, "Pesanan tidak ditemukan.");
  if (o.done) throw new HttpError(409, "Penerimaan pesanan ini sudah dikonfirmasi.");
  if (o.status !== "DISPATCHED" && o.status !== "DONE") throw new HttpError(409, "Penerimaan bisa dikonfirmasi setelah barang dikirim.");
  return o.status;
}
/** `true` bila konfirmasi ini yang menyelesaikan pesanan. */
export const confirmReceipt = (id: string, userId: string, r: Omit<Receipt, "at">) => tx(async (t) => {
  await lockOwned(t, id, userId);
  const status = await openReceipt(id, userId, t);
  await t.query("UPDATE orders SET receipt=$2 WHERE id=$1", [id, JSON.stringify({ ...r, at: new Date().toISOString() })]);
  return status === "DISPATCHED" && move(t, id, status, "DONE", null, null, `${r.by}, pelanggan`);
});
export const receiptOf = async (id: string) => (await query<{ receipt: Receipt | null }>("SELECT receipt FROM orders WHERE id=$1", [id]))[0]?.receipt ?? null;

/** Kontak dan persetujuan yang tersimpan saat proof dikunci, untuk dokumen PDF. */
export const approvalOf = async (id: string) => (await query<{ name: string; phone: string; email: string | null; company: string | null; address: string; map: string | null; npwp: string | null; terms: Agreed | null }>("SELECT contact_name AS name, contact_phone AS phone, contact_email AS email, contact_company AS company, shipping_address AS address, shipping_map AS map, contact_npwp AS npwp, terms FROM orders WHERE id=$1", [id]))[0]!;

export type OpsOrder = Order & { contact_name: string; contact_phone: string; contact_email: string | null; contact_company: string | null; shipping_address: string; shipping_map: string | null; units: number[]; proofs: Proof[] };
export type Proof = { item_id: string; mockup_url: string; print_file_url: string; qa_score: number; qa_flags: { level: string; message: string }[]; created_at: string };
export const proofsOf = (orderId: string) => query<Proof>("SELECT item_id,mockup_url,print_file_url,qa_score,qa_flags,created_at FROM design_proofs WHERE order_id=$1 AND is_locked", [orderId]);

export async function opsOrders(where: Status[] | { id: string }): Promise<OpsOrder[]> {
  const orders = await listOrders(Array.isArray(where) ? { statuses: where } : where), ids = orders.map((o) => o.id);
  const [{ skus }, contacts, proofs] = await Promise.all([
    catalog(), query("SELECT o.id, COALESCE(contact_name,u.name,'Tamu') AS contact_name, COALESCE(contact_phone,u.phone) AS contact_phone, COALESCE(contact_email,u.email) AS contact_email, COALESCE(contact_company,u.company) AS contact_company, COALESCE(shipping_address,u.address) AS shipping_address, shipping_map FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id = ANY($1)", [ids]),
    query<Proof & { order_id: string }>("SELECT order_id,item_id,mockup_url,print_file_url,qa_score,qa_flags,created_at FROM design_proofs WHERE order_id = ANY($1) AND is_locked", [ids])]);
  return orders.map((o) => ({ ...o, ...(contacts.find((c) => c.id === o.id) as any), units: o.items.map((i) => unitsToProduce(skus.find((s) => s.id === i.sku.id)!, o.qty)), proofs: proofs.filter((p) => p.order_id === o.id) }));
}
export const orderNumber = async (id: string) => (await query<{ order_number: string }>("SELECT order_number FROM orders WHERE id=$1", [id]))[0]?.order_number;
export type Event = { status: Status; note: string | null; file_id: string | null; actor: string | null; created_at: Date };
export const eventsOf = (id: string) => query<Event>("SELECT status,note,file_id,actor,created_at FROM order_events WHERE order_id=$1 ORDER BY id", [id]);
