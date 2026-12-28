// Aturan pajak yang dipakai bersama server dan browser. Tarif bisa diubah admin di /ops/settings/tax.
export const INCOME = {
  NONE: "Dihitung akuntan (tidak dihitung otomatis)",
  FINAL_OP: "PPh final UMKM, orang pribadi (omzet Rp 500 juta pertama per tahun bebas)",
  FINAL: "PPh final UMKM, PT perorangan atau koperasi (dari seluruh omzet)",
} as const;
export type Income = keyof typeof INCOME;
/** PPN = harga × num/den × rate%. PMK 131/2024: 12% dari 11/12 harga, jadi efektif 11%. */
export type Tax = { pkp: boolean; rate: number; num: number; den: number; income: Income; income_rate: number; withhold: boolean };
export const NO_TAX: Tax = { pkp: false, rate: 12, num: 11, den: 12, income: "NONE", income_rate: 0.5, withhold: false };
/** Batas omzet setahun: di atasnya wajib menjadi PKP dan tidak bisa lagi memakai PPh final UMKM. */
export const PKP_LIMIT = 4_800_000_000;
const FREE_OP = 500_000_000;

export type Vat = Pick<Tax, "pkp" | "rate" | "num" | "den">;
export const ppnOf = (net: number, t: Vat) => (t.pkp ? Math.round((net * t.num * t.rate) / (t.den * 100)) : 0);
/** PPN yang terkandung dalam harga yang sudah termasuk pajak. */
export const ppnInside = (gross: number, t: Vat) => (t.pkp ? gross - Math.round(gross / (1 + (t.num * t.rate) / (t.den * 100))) : 0);
/** Dasar pengenaan pajak nilai lain. */
export const baseOf = (net: number, t: Vat) => Math.round((net * t.num) / t.den);
export const rate = (n: number) => `${n.toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`;

/** Potongan PPh saat membayar pihak lain; tarif null diisi sendiri. */
export const PPH = { "21": { label: "PPh 21 (upah)", rate: null }, "23": { label: "PPh 23 (jasa), 2%", rate: 2 }, "42": { label: "PPh 4(2) (sewa tempat), 10%", rate: 10 } } as const;
export type PphKind = keyof typeof PPH;

export type TaxMonth = { month: string; sales: number; out: number; in: number; held: number };
export type Paid = Record<"PPN_PAY" | "PPH_PAY" | "PPH_FINAL", Record<string, number>>;
export type TaxRow = TaxMonth & { ppn: number; /** Lebih bayar yang dibawa ke bulan berikutnya. */ carry: number; taxable: number; income: number; left: { ppn: number; held: number; income: number }; due: { ppn: string; pph: string } };
const next = (m: string) => { const [y, n] = m.split("-").map(Number) as [number, number]; return new Date(Date.UTC(y, n, 1)).toISOString().slice(0, 7); };
/** PPh paling lambat tanggal 15 bulan berikutnya, PPN akhir bulan berikutnya. */
export const deadlines = (m: string) => ({ pph: `${next(m)}-15`, ppn: new Date(Date.parse(`${next(next(m))}-01`) - 864e5).toISOString().slice(0, 10) });
/** Rekap per masa pajak, urut dari bulan pertama pembukuan supaya kompensasi PPN dan omzet kumulatif benar. shortcut: bulan lama dihitung dengan skema PPh yang berlaku sekarang; simpan skema per bulan bila skemanya pernah berganti. */
export function taxRows(months: TaxMonth[], paid: Paid, t: Tax): TaxRow[] {
  let carry = 0, year = "", total = 0;
  const free = t.income === "FINAL_OP" ? FREE_OP : 0, over = (n: number) => Math.max(0, n - free);
  return months.map((m) => {
    const net = Math.round(m.out - m.in) - carry, ppn = Math.max(0, net);
    carry = Math.max(0, -net);
    if (m.month.slice(0, 4) !== year) { year = m.month.slice(0, 4); total = 0; }
    const taxable = t.income === "NONE" ? 0 : Math.max(0, over(total + m.sales) - over(total)), income = Math.round((taxable * t.income_rate) / 100);
    total += m.sales;
    const rest = (k: keyof Paid, n: number) => Math.max(0, Math.round(n - (paid[k][m.month] ?? 0)));
    return { ...m, ppn, carry, taxable, income, left: { ppn: rest("PPN_PAY", ppn), held: rest("PPH_PAY", m.held), income: rest("PPH_FINAL", income) }, due: deadlines(m.month) };
  });
}
