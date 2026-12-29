import "server-only";
import { ADVANCE, AI_SALES, CANCEL_FEE, CAPITAL, CASH, COGS, COST_DIFF, DOUBLE, PAYABLE, PPH_OUT, SALES, STOCK, STOCK_DIFF, VAT_IN, VAT_OUT, WIP, category, profit, type Balances, type CategoryId, type Flow } from "./accounts.ts";
import { query, tx, type Tx } from "./db.ts";
import { fillCosts } from "./orders.ts";
import type { Segment, Status } from "./types.ts";

const day = (c: string) => `(${c} AT TIME ZONE 'Asia/Jakarta')::date`;
const fresh = (prefix: string, id: string) => `NOT EXISTS (SELECT 1 FROM journal_entries j WHERE j.source='${prefix}:'||${id})`;
const cents = (n: number) => Math.round(n * 100) / 100;

type Entry = { source: string; date: string; memo: string; order?: string | null; flow?: Flow | null };
/** Nilai positif = debit, negatif = kredit. Jurnal yang tidak seimbang menggagalkan seluruh transaksi. */
async function post(t: Tx, e: Entry, lines: [string, number][]) {
  const rows = lines.map(([a, n]) => [a, cents(n)] as const).filter(([, n]) => n);
  if (!rows.length) return;
  if (cents(rows.reduce((s, [, n]) => s + n, 0))) throw new Error(`Jurnal ${e.source} tidak seimbang: ${JSON.stringify(rows)}`);
  const cash = rows.some(([a]) => a === CASH);
  const [j] = await t.query<{ id: string }>("INSERT INTO journal_entries (source,date,memo,flow,order_id) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (source) DO NOTHING RETURNING id", [e.source, e.date, e.memo.slice(0, 300), cash ? e.flow : null, e.order ?? null]);
  if (j) await t.query(`INSERT INTO journal_lines (entry_id,account,debit,credit) VALUES ${rows.map((_, i) => `($1,$${i * 3 + 2},$${i * 3 + 3},$${i * 3 + 4})`).join(",")}`, [j.id, ...rows.flatMap(([a, n]) => [a, Math.max(n, 0), Math.max(-n, 0)])]);
}

/** Menjurnal semua kejadian yang belum dijurnal. Dipanggil sebelum laporan dibaca, jadi pembukuan tidak pernah bisa menahan pembayaran atau pengiriman. */
export async function syncLedger() {
  await fillCosts();
  await tx(async (t) => {
    const pays = await t.query(`SELECT p.id,p.kind,p.status,p.amount,p.ppn,p.gateway_id,p.order_id, ${day("p.paid_at")} AS day, ${day("COALESCE(p.refunded_at,p.paid_at)")} AS back FROM payments p
      WHERE p.paid_at IS NOT NULL AND p.status IN ('PAID','EXTRA','REFUNDED') AND (${fresh("pay", "p.id")} OR (p.status='REFUNDED' AND ${fresh("refund", "p.id")})) ORDER BY p.paid_at, p.id`);
    for (const p of pays) {
      await post(t, { source: `pay:${p.id}`, date: p.day, memo: `${p.kind === "CREDIT" ? "Kredit AI" : p.status === "PAID" ? (p.kind === "DP" ? "DP" : "Pelunasan") : "Pembayaran dobel"} ${p.gateway_id}`, order: p.order_id, flow: "CUSTOMER" }, p.kind !== "CREDIT" && p.status !== "PAID" ? [[CASH, p.amount], [DOUBLE, -p.amount]] : [[CASH, p.amount], [p.kind === "CREDIT" ? AI_SALES : ADVANCE, p.ppn - p.amount], [VAT_OUT, -p.ppn]]);
      if (p.status === "REFUNDED") await post(t, { source: `refund:${p.id}`, date: p.back, memo: `Pengembalian pembayaran dobel ${p.gateway_id}`, order: p.order_id, flow: "REFUND" }, [[DOUBLE, p.amount], [CASH, -p.amount]]);
    }

    const moves = await t.query(`SELECT m.id::text AS id, m.kind, m.value, m.order_id, ${day("m.created_at")} AS day, s.name FROM stock_moves m JOIN skus s ON s.id=m.sku_id WHERE m.bill_id IS NULL AND m.value<>0 AND ${fresh("stock", "m.id")} ORDER BY m.id`);
    for (const m of moves) await post(t, { source: `stock:${m.id}`, date: m.day, memo: `${m.kind === "ORDER" ? (m.value > 0 ? "Stok kembali, pesanan dibatalkan" : "Stok dipakai pesanan") : ["COUNT", "OUT"].includes(m.kind) ? "Koreksi stok" : "Saldo stok"}: ${m.name}`, order: m.order_id }, [[STOCK, m.value], [m.kind === "ORDER" ? WIP : ["COUNT", "OUT"].includes(m.kind) ? STOCK_DIFF : CAPITAL, -m.value]]);

    const bills = await t.query<{ id: string; category: CategoryId; date: string; vendor: string; ref: string; note: string; amount: number; ppn: number; pph: number; order_id: string | null; paid_on: string | null; void_on: string | null; got: number | null; back: number | null }>(
      `SELECT b.*, (SELECT SUM(value) FROM stock_moves WHERE bill_id=b.id AND kind='IN') AS got, (SELECT SUM(value) FROM stock_moves WHERE bill_id=b.id AND kind='VOID') AS back FROM bills b
       WHERE ${fresh("bill", "b.id")} OR (b.paid_on IS NOT NULL AND ${fresh("billpay", "b.id")}) OR (b.void_on IS NOT NULL AND ${fresh("void", "b.id")}) ORDER BY b.date, b.created_at, b.id`);
    for (const b of bills) {
      const c = category(b.category), memo = [c.label, b.vendor, b.ref, b.note].filter(Boolean).join(", "), base = { order: b.order_id, flow: c.flow };
      const to = c.contra ?? PAYABLE, stock = b.category === "STOCK", total = b.amount + b.ppn - b.pph;
      await post(t, { ...base, source: `bill:${b.id}`, date: b.date, memo }, [...(stock ? [[STOCK, b.got ?? 0], [STOCK_DIFF, b.amount - (b.got ?? 0)]] : [[c.account, b.amount]]) as [string, number][], [VAT_IN, b.ppn], [PPH_OUT, -b.pph], [to, -total]]);
      if (b.paid_on && !c.contra) await post(t, { ...base, source: `billpay:${b.id}`, date: b.paid_on, memo: `Bayar: ${memo}` }, [[PAYABLE, total], [CASH, -total]]);
      if (!b.void_on) continue;
      // Nota yang sudah dibayar lalu dibatalkan berarti uangnya kembali.
      const back = b.paid_on && !c.contra ? CASH : to;
      await post(t, { ...base, source: `void:${b.id}`, date: b.void_on, memo: `Pembatalan: ${memo}` }, [...(stock ? [[STOCK, b.back ?? 0], [STOCK_DIFF, -b.amount - (b.back ?? 0)]] : [[c.account, -b.amount]]) as [string, number][], [VAT_IN, -b.ppn], [PPH_OUT, b.pph], [back, total]]);
    }

    const sales = await t.query(`SELECT o.id, o.order_number, o.total_price-o.ppn AS total_price, o.total_cost, ${day("MIN(e.created_at)")} AS day FROM order_events e JOIN orders o ON o.id=e.order_id WHERE e.status='DISPATCHED' AND ${fresh("sale", "o.id")} GROUP BY o.id ORDER BY 5, o.id`);
    for (const o of sales) await post(t, { source: `sale:${o.id}`, date: o.day, memo: `Penjualan ${o.order_number}, barang dikirim`, order: o.id }, [[ADVANCE, o.total_price], [SALES, -o.total_price], [COGS, o.total_cost ?? 0], [WIP, -(o.total_cost ?? 0)]]);

    // Uang muka pesanan batal terbagi: biaya yang ditahan dan sisa yang harus dikembalikan. PPN-nya dibalik karena tidak ada penyerahan barang.
    const cancelled = await t.query(`SELECT o.id, o.order_number, o.cancel_fee AS fee, o.refunded_on AS back, p.paid, p.ppn, (SELECT ${day("MIN(e.created_at)")} FROM order_events e WHERE e.order_id=o.id AND e.status='CANCELLED') AS day
      FROM orders o JOIN (SELECT order_id, SUM(amount) AS paid, SUM(ppn)::int AS ppn FROM payments WHERE status='PAID' GROUP BY order_id) p ON p.order_id=o.id
      WHERE o.status='CANCELLED' AND (${fresh("cancel", "o.id")} OR (o.refunded_on IS NOT NULL AND ${fresh("cancelpay", "o.id")}))`);
    for (const o of cancelled) {
      await post(t, { source: `cancel:${o.id}`, date: o.day, memo: `Pembatalan ${o.order_number}`, order: o.id }, [[ADVANCE, o.paid - o.ppn], [VAT_OUT, o.ppn], [CANCEL_FEE, -o.fee], [DOUBLE, o.fee - o.paid]]);
      if (o.back) await post(t, { source: `cancelpay:${o.id}`, date: o.back, memo: `Pengembalian uang ${o.order_number}`, order: o.id, flow: "REFUND" }, [[DOUBLE, o.paid - o.fee], [CASH, o.fee - o.paid]]);
    }

    const closed = await t.query(`SELECT o.id, o.order_number, o.cost_closed_on AS day, (SELECT COALESCE(SUM(l.debit-l.credit),0) FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE e.order_id=o.id AND l.account='${WIP}') AS rest FROM orders o WHERE o.cost_closed_on IS NOT NULL AND ${fresh("close", "o.id")}`);
    for (const o of closed) await post(t, { source: `close:${o.id}`, date: o.day, memo: `Selisih biaya produksi ${o.order_number}`, order: o.id }, [[COST_DIFF, o.rest], [WIP, -o.rest]]);
  });
}

const BEGIN = "2000-01-01";
export async function balances(from: string | null, to: string): Promise<Balances> {
  const rows = await query<{ account: string; n: number }>("SELECT l.account, SUM(l.debit-l.credit) AS n FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE e.date BETWEEN $1 AND $2 GROUP BY l.account", [from ?? BEGIN, to]);
  return Object.fromEntries(rows.map((r) => [r.account, r.n]));
}

export async function balanceSheet(to: string) {
  const [b, year, [wip]] = await Promise.all([balances(null, to), balances(`${to.slice(0, 4)}-01-01`, to),
    query<{ asset: number; owed: number }>(`SELECT COALESCE(SUM(GREATEST(n,0)),0) AS asset, COALESCE(SUM(GREATEST(-n,0)),0) AS owed FROM (SELECT SUM(l.debit-l.credit) AS n FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE l.account='${WIP}' AND e.date<=$1 GROUP BY e.order_id) x`, [to])]);
  const net = profit(b).net, current = profit(year).net, at = (a: string) => b[a] ?? 0, vat = at(VAT_IN) + at(VAT_OUT);
  const assets: [string, number][] = [["Kas & bank", at(CASH)], ["Persediaan barang", at(STOCK)], ["Barang dalam proses", wip!.asset], ["PPN lebih bayar", Math.max(0, vat)], ["Peralatan", at("1-2000")], ["Akumulasi penyusutan", at("1-2900")]];
  // Pesanan yang sudah dikirim tetapi nota vendornya belum dicatat: biayanya sudah diakui, jadi masih menjadi kewajiban.
  const debts: [string, number][] = [["Uang muka pelanggan", -at(ADVANCE)], ["Utang vendor", -at(PAYABLE)], ["Biaya produksi yang notanya belum dicatat", wip!.owed], ["Uang pelanggan yang harus dikembalikan", -at(DOUBLE)], ["Utang PPN", Math.max(0, -vat)], ["Utang PPh yang dipotong", -at(PPH_OUT)], ["Pinjaman", -at("2-2000")]];
  const equity: [string, number][] = [["Modal pemilik", -at(CAPITAL)], ["Prive", -at("3-1100")], ["Laba tahun-tahun sebelumnya", net - current], ["Laba tahun berjalan", current]];
  const total = (r: [string, number][]) => cents(r.reduce((n, [, v]) => n + v, 0));
  return { assets, debts, equity, totals: { assets: total(assets), debts: total(debts), equity: total(equity) }, balanced: total(assets) === cents(total(debts) + total(equity)) };
}

export async function cashFlow(from: string, to: string) {
  const [[open], rows] = await Promise.all([
    query<{ n: number }>(`SELECT COALESCE(SUM(l.debit-l.credit),0) AS n FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE l.account='${CASH}' AND e.date<$1`, [from]),
    query<{ flow: Flow; n: number }>(`SELECT e.flow, SUM(l.debit-l.credit) AS n FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE l.account='${CASH}' AND e.date BETWEEN $1 AND $2 GROUP BY e.flow`, [from, to])]);
  const flows = Object.fromEntries(rows.map((r) => [r.flow, r.n])) as Partial<Record<Flow, number>>, change = rows.reduce((n, r) => n + r.n, 0);
  return { open: open!.n, flows, change, close: open!.n + change };
}

/** Laba rugi serta kas masuk dan keluar per bulan; `months` = tanggal pertama tiap bulan. */
export async function monthly(months: string[], to: string) {
  const [rows, cash] = await Promise.all([
    query<{ m: string; account: string; n: number }>("SELECT to_char(e.date,'YYYY-MM') AS m, l.account, SUM(l.debit-l.credit) AS n FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE e.date BETWEEN $1 AND $2 AND l.account >= '4' GROUP BY 1,2", [months[0], to]),
    query<{ m: string; got: number; spent: number }>(`SELECT to_char(e.date,'YYYY-MM') AS m, SUM(l.debit) AS got, SUM(l.credit) AS spent FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE e.date BETWEEN $1 AND $2 AND l.account='${CASH}' GROUP BY 1`, [months[0], to])]);
  return months.map((iso) => {
    const m = iso.slice(0, 7), c = cash.find((r) => r.m === m);
    return { month: iso, ...profit(Object.fromEntries(rows.filter((r) => r.m === m).map((r) => [r.account, r.n]))), cashIn: c?.got ?? 0, cashOut: c?.spent ?? 0 };
  });
}

export type OrderCost = { id: string; order_number: string; status: Status; segment: Segment; contact_name: string | null; sent: string | null; /** Sebelum PPN; pada pesanan batal: biaya pembatalannya. */ total_price: number; total_cost: number; /** Nota vendor dan stok yang sudah dicatat. */ actual: number; cost_closed_on: string | null };
/** Laba per pesanan. Pesanan yang belum dikirim ikut selama `open`, supaya nota vendornya bisa dicatat lebih awal. */
export const orderCosts = (where: { from: string; to: string } | { orderId: string } | "OPEN") => query<OrderCost>(
  `SELECT * FROM (SELECT o.id, o.order_number, o.status, o.segment, o.contact_name, COALESCE(o.cancel_fee, o.total_price-o.ppn) AS total_price, CASE WHEN o.cancel_fee IS NULL THEN COALESCE(o.total_cost,0) ELSE 0 END AS total_cost, o.cost_closed_on,
     (SELECT e.date FROM journal_entries e WHERE e.source='sale:'||o.id) AS sent,
     (SELECT COALESCE(SUM(l.debit-l.credit),0) FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE e.order_id=o.id AND l.account='${WIP}' AND e.source NOT LIKE 'sale:%' AND e.source NOT LIKE 'close:%') AS actual
   FROM orders o WHERE o.status NOT IN ('DRAFT','DESIGNING','PROOF_LOCKED')) x WHERE ${where === "OPEN" ? "cost_closed_on IS NULL ORDER BY sent NULLS LAST, order_number" : "orderId" in where ? "id=$1" : "sent BETWEEN $1 AND $2 ORDER BY sent DESC, order_number DESC"}`, where === "OPEN" ? [] : "orderId" in where ? [where.orderId] : [where.from, where.to]);

export type JournalRow = { id: number; date: string; memo: string; source: string; account: string; debit: number; credit: number };
export const JOURNAL_LIMIT = 300;
/** `account` menyaring baris, untuk buku besar satu akun. */
export const journal = (from: string, to: string, account: string | null, limit: number | null) => query<JournalRow>(
  `SELECT e.id::int AS id, e.date, e.memo, e.source, l.account, l.debit, l.credit FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id
   WHERE e.date BETWEEN $1 AND $2 AND ($3::text IS NULL OR l.account=$3) ORDER BY e.date DESC, e.id DESC, l.credit, l.account ${limit ? `LIMIT ${Math.trunc(limit)}` : ""}`, [from, to, account]);
