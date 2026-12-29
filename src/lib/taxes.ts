import "server-only";
import { AI_SALES, PPH_OUT, SALES, VAT_IN, VAT_OUT } from "./accounts.ts";
import { getContent } from "./cms.ts";
import { query, type Tx } from "./db.ts";
import { HttpError, oneOf } from "./http.ts";
import { INCOME, NO_TAX, taxRows, type Income, type Paid, type Tax, type TaxMonth } from "./tax.ts";

/** `null` selama admin belum pernah menyimpan pengaturan pajak. */
export const savedTax = async (t: Tx = { query }) => (await t.query<{ value: Tax; created_at: Date }>("SELECT value, created_at FROM tax_settings ORDER BY id DESC LIMIT 1"))[0] ?? null;
export const getTax = async (t?: Tx): Promise<Tax> => (await savedTax(t))?.value ?? NO_TAX;

const percent = (v: unknown, max: number, name: string) => {
  if (typeof v !== "number" || !(v >= 0 && v <= max) || Math.abs(v * 100 - Math.round(v * 100)) > 1e-6) throw new HttpError(400, `${name} harus 0 sampai ${max}, paling banyak dua angka di belakang koma.`);
  return v;
};
export async function saveTax(b: Record<string, unknown>) {
  const full = oneOf(b.base, ["11/12", "1"], "Dasar pengenaan") === "1";
  const value: Tax = { pkp: b.pkp === true, rate: percent(b.rate, 25, "Tarif PPN"), num: full ? 1 : 11, den: full ? 1 : 12, income: oneOf(b.income, Object.keys(INCOME) as Income[], "Skema PPh"), income_rate: percent(b.income_rate, 10, "Tarif PPh final"), withhold: b.withhold === true };
  if (value.pkp && ![15, 16].includes((await getContent()).documents.npwp.replace(/\D/g, "").length)) throw new HttpError(409, "Isi NPWP usaha dulu di CMS, bagian Proof & invoice. NPWP wajib ada sebelum memungut PPN.");
  await query("INSERT INTO tax_settings (value) VALUES ($1)", [JSON.stringify(value)]);
}
/** Nomor seri faktur pajak: 16 angka (lama) atau 17 (Coretax); kosong menghapusnya. */
export const serial = (v: unknown) => {
  const s = String(v ?? "").replace(/[\s.-]/g, "");
  if (s && !/^\d{16,17}$/.test(s)) throw new HttpError(400, "Nomor faktur pajak harus 16 atau 17 angka.");
  return s || null;
};
export const npwp = (v: unknown) => {
  const s = String(v ?? "").replace(/[\s.-]/g, "");
  if (s && !/^\d{15,16}$/.test(s)) throw new HttpError(400, "NPWP atau NIK harus 15 atau 16 angka.");
  return s || null;
};

/** Semua masa pajak dari awal pembukuan sampai bulan ini. Panggil syncLedger() dulu. */
export async function taxReport(now: string) {
  const [tax, rows, bills] = await Promise.all([getTax(),
    // Setoran pajak sendiri (flow TAX) bukan pajak yang timbul di bulan itu.
    query<{ m: string; account: string; n: number }>(`SELECT to_char(e.date,'YYYY-MM') AS m, l.account, SUM(l.credit-l.debit) AS n FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id
      WHERE l.account = ANY($1) AND e.date<=$2 AND e.flow IS DISTINCT FROM 'TAX' GROUP BY 1,2`, [[SALES, AI_SALES, VAT_OUT, VAT_IN, PPH_OUT], now]),
    query<{ category: keyof Paid; period: string; n: number }>("SELECT category, period, SUM(amount) AS n FROM bills WHERE period IS NOT NULL AND void_on IS NULL GROUP BY 1,2")]);
  const at = (m: string, ...accounts: string[]) => rows.reduce((n, r) => (r.m === m && accounts.includes(r.account) ? n + r.n : n), 0), months: TaxMonth[] = [];
  for (let m = rows.reduce((a, r) => (r.m < a ? r.m : a), now.slice(0, 7)); m <= now.slice(0, 7); m = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 1)).toISOString().slice(0, 7))
    months.push({ month: m, sales: at(m, SALES, AI_SALES), out: at(m, VAT_OUT), in: -at(m, VAT_IN), held: at(m, PPH_OUT) });
  const paid: Paid = { PPN_PAY: {}, PPH_PAY: {}, PPH_FINAL: {} };
  for (const b of bills) paid[b.category][b.period] = b.n;
  const list = taxRows(months, paid, tax);
  /** Pajak bulan yang sudah lewat dan belum dicatat setorannya. */
  const open = list.filter((r) => r.month < now.slice(0, 7)).flatMap((r) => [
    { category: "PPN_PAY" as const, label: "PPN", month: r.month, amount: r.left.ppn, due: r.due.ppn }, { category: "PPH_FINAL" as const, label: "PPh final", month: r.month, amount: r.left.income, due: r.due.pph }, { category: "PPH_PAY" as const, label: "PPh potongan", month: r.month, amount: r.left.held, due: r.due.pph }]).filter((x) => x.amount > 0);
  return { tax, rows: list, open };
}

export type TaxInvoice = { id: string; gateway_id: string; kind: string; day: string; amount: number; ppn: number; tax: Tax | null; tax_invoice: string | null; name: string | null; npwp: string | null; /** PPN-nya sudah dibalik di jurnal. */ cancelled: boolean };
/** Pembayaran yang memuat PPN: satu faktur pajak untuk tiap pembayaran, karena PPN uang muka terutang saat uangnya diterima. */
export const taxInvoices = (year: string) => query<TaxInvoice>(`SELECT p.id, p.gateway_id, p.kind, (p.paid_at AT TIME ZONE 'Asia/Jakarta')::date AS day, p.amount, p.ppn, o.tax, p.tax_invoice, COALESCE(NULLIF(o.contact_company,''),o.contact_name,u.name) AS name, o.contact_npwp AS npwp, o.status='CANCELLED' AS cancelled
  FROM payments p LEFT JOIN orders o ON o.id=p.order_id LEFT JOIN users u ON u.id=p.user_id WHERE p.status='PAID' AND p.ppn>0 AND to_char(p.paid_at AT TIME ZONE 'Asia/Jakarta','YYYY')=$1 ORDER BY p.paid_at DESC, p.id`, [year]);
