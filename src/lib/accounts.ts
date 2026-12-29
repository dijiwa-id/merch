import type { Segment } from "./types.ts";

export const SEGMENT_NAME: Record<Segment, string> = { WEDDING: "Pernikahan", CORPORATE: "Korporat", UMKM: "UMKM" };
/** Bagan akun. Angka pertama menentukan kelompok: 1 aset, 2 kewajiban, 3 modal, 4 pendapatan, 5 HPP, 6 biaya usaha, 7 pajak. */
export const ACCOUNTS: Record<string, string> = {
  "1-1000": "Kas & bank", "1-1200": "Persediaan barang", "1-1300": "Barang dalam proses", "1-1400": "PPN masukan", "1-2000": "Peralatan", "1-2900": "Akumulasi penyusutan",
  "2-1000": "Uang muka pelanggan", "2-1100": "Utang vendor", "2-1200": "Uang pelanggan yang harus dikembalikan", "2-1300": "PPN keluaran", "2-1400": "PPh yang dipotong dari pihak lain", "2-2000": "Pinjaman",
  "3-1000": "Modal pemilik", "3-1100": "Prive (penarikan pemilik)",
  "4-1000": "Penjualan", "4-1100": "Penjualan kredit AI", "4-1200": "Biaya pembatalan dari pelanggan", "4-1900": "Pendapatan lain",
  "5-1000": "HPP pesanan (biaya standar)", "5-1100": "Selisih persediaan", "5-1200": "Selisih biaya produksi", "5-1300": "Bahan & kemasan borongan",
  "6-1000": "Gaji & upah", "6-1100": "Sewa, listrik, internet", "6-1200": "Pemasaran", "6-1300": "Ongkos kirim", "6-1400": "Biaya payment gateway", "6-1500": "Perangkat lunak & AI", "6-1600": "Perawatan alat", "6-1800": "Bunga & administrasi bank", "6-1900": "Penyusutan", "6-2000": "Biaya lain",
  "7-1000": "Pajak penghasilan & lainnya",
};
export const CASH = "1-1000", STOCK = "1-1200", WIP = "1-1300", ADVANCE = "2-1000", PAYABLE = "2-1100", DOUBLE = "2-1200", VAT_IN = "1-1400", VAT_OUT = "2-1300", PPH_OUT = "2-1400", CAPITAL = "3-1000", SALES = "4-1000", AI_SALES = "4-1100", CANCEL_FEE = "4-1200", COGS = "5-1000", STOCK_DIFF = "5-1100", COST_DIFF = "5-1200";

export const FLOWS = { CUSTOMER: "Penerimaan dari pelanggan", REFUND: "Pengembalian ke pelanggan", INCOME: "Pendapatan lain", VENDOR: "Pembayaran vendor & bahan", EXPENSE: "Pembayaran biaya usaha", TAX: "Pembayaran pajak", INVEST: "Pembelian peralatan", LOAN: "Pinjaman (bersih)", OWNER: "Setoran & penarikan pemilik" } as const;
export type Flow = keyof typeof FLOWS;
/** Tiga kelompok baku laporan arus kas. */
export const FLOW_GROUPS: [string, Flow[]][] = [["Aktivitas operasi", ["CUSTOMER", "REFUND", "INCOME", "VENDOR", "EXPENSE", "TAX"]], ["Aktivitas investasi", ["INVEST"]], ["Aktivitas pendanaan", ["LOAN", "OWNER"]]];

/** `account` didebit; lawannya utang vendor sampai dibayar, atau `contra` bila langsung selesai. */
type Category = { label: string; group: string; account: string; contra?: string; flow: Flow | null; /** Setoran untuk satu masa pajak. */ period?: true };
const cost = (label: string, account: string, flow: Flow = "EXPENSE"): Category => ({ label, group: "Biaya usaha", account, flow });
export const CATEGORIES = {
  STOCK: { label: "Beli stok produk", group: "Pengadaan", account: STOCK, flow: "VENDOR" },
  ORDER: { label: "Biaya untuk satu pesanan (barang, cetak, kemasan)", group: "Pengadaan", account: WIP, flow: "VENDOR" },
  SUPPLIES: { label: "Bahan & kemasan borongan", group: "Pengadaan", account: "5-1300", flow: "VENDOR" },
  SALARY: cost("Gaji & upah", "6-1000"), RENT: cost("Sewa, listrik, internet", "6-1100"), MARKETING: cost("Pemasaran", "6-1200"), SHIPPING: cost("Ongkos kirim", "6-1300"),
  GATEWAY: cost("Biaya payment gateway (Midtrans)", "6-1400"), SOFTWARE: cost("Perangkat lunak & AI", "6-1500"), REPAIR: cost("Perawatan alat", "6-1600"), BANK: cost("Bunga & administrasi bank", "6-1800"), OTHER: cost("Biaya lain", "6-2000"),
  PPN_PAY: { label: "Setor PPN", group: "Pajak", account: "2-1300", contra: CASH, flow: "TAX", period: true },
  PPH_FINAL: { label: "PPh final UMKM", group: "Pajak", account: "7-1000", flow: "TAX", period: true },
  PPH_PAY: { label: "Setor PPh yang dipotong", group: "Pajak", account: "2-1400", contra: CASH, flow: "TAX", period: true },
  TAX: { label: "Pajak lain (PPh badan, angsuran, denda)", group: "Pajak", account: "7-1000", flow: "TAX" },
  DEPRECIATE: { label: "Penyusutan alat (tanpa uang keluar)", group: "Biaya usaha", account: "6-1900", contra: "1-2900", flow: null },
  ASSET: { label: "Beli peralatan", group: "Aset & modal", account: "1-2000", flow: "INVEST" },
  CAPITAL: { label: "Setoran modal pemilik", group: "Aset & modal", account: CASH, contra: CAPITAL, flow: "OWNER" },
  DRAW: { label: "Penarikan pemilik (prive)", group: "Aset & modal", account: "3-1100", contra: CASH, flow: "OWNER" },
  LOAN: { label: "Pinjaman diterima", group: "Aset & modal", account: CASH, contra: "2-2000", flow: "LOAN" },
  REPAY: { label: "Bayar pokok pinjaman", group: "Aset & modal", account: "2-2000", contra: CASH, flow: "LOAN" },
  INCOME: { label: "Pendapatan lain diterima", group: "Aset & modal", account: CASH, contra: "4-1900", flow: "INCOME" },
} as const satisfies Record<string, Category>;
export type CategoryId = keyof typeof CATEGORIES;
/** PPN masukan dan potongan PPh hanya ada di pembelian dan biaya yang ditagih pihak lain. */
export const taxed = (c: Category) => !c.contra && !c.period && c.flow !== "TAX";
export const category = (id: CategoryId): Category => CATEGORIES[id];

export type Balances = Record<string, number>; // debit dikurangi kredit
const sum = (b: Balances, prefix: string, sign: 1 | -1) => sign * Object.entries(b).reduce((n, [a, v]) => (a.startsWith(prefix) ? n + v : n), 0) || 0;
/** Baris laporan dari satu kelompok akun; `sign` -1 untuk akun yang saldonya di kredit. */
export const rowsOf = (b: Balances, prefix: string, sign: 1 | -1) => Object.keys(ACCOUNTS).filter((a) => a.startsWith(prefix) && b[a]).map((a) => ({ account: a, name: ACCOUNTS[a]!, amount: sign * b[a]! }));
export function profit(b: Balances) {
  const revenue = sum(b, "4", -1), cogs = sum(b, "5", 1), gross = revenue - cogs, expense = sum(b, "6", 1), before = gross - expense, tax = sum(b, "7", 1);
  return { revenue, cogs, gross, expense, before, tax, net: before - tax };
}
export const pct = (part: number, whole: number) => (whole > 0 ? `${((part / whole) * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%` : "-");

const months = (iso: string, n: number) => {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number], last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
};
const days = (iso: string, n: number) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);
export const PERIODS = { month: "Bulan ini", last: "Bulan lalu", quarter: "3 bulan", year: "Tahun ini", custom: "Pilih tanggal" } as const;
export type Period = { id: keyof typeof PERIODS; from: string; to: string; /** Pembanding yang sama panjang. */ before: { from: string; to: string } };
const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
/** Periode dari alamat halaman; isian yang tidak masuk akal kembali ke bulan ini. */
export function periodOf(q: { p?: unknown; from?: unknown; to?: unknown }, now: string): Period {
  const first = `${now.slice(0, 8)}01`, back = (id: Period["id"], from: string, to: string, n: number): Period => ({ id, from, to, before: { from: months(from, -n), to: months(to, -n) } });
  if (q.p === "custom" && isDay(q.from) && isDay(q.to) && q.from <= q.to) {
    const n = Math.round((Date.parse(q.to) - Date.parse(q.from)) / 864e5) + 1;
    return { id: "custom", from: q.from, to: q.to, before: { from: days(q.from, -n), to: days(q.from, -1) } };
  }
  if (q.p === "last") return { id: "last", from: months(first, -1), to: days(first, -1), before: { from: months(first, -2), to: days(months(first, -1), -1) } };
  if (q.p === "quarter") return back("quarter", months(first, -2), now, 3);
  if (q.p === "year") return back("year", `${now.slice(0, 4)}-01-01`, now, 12);
  return back("month", first, now, 1);
}
/** Awal bulan, `n` bulan terakhir termasuk bulan ini. */
export const lastMonths = (now: string, n: number) => Array.from({ length: n }, (_, i) => months(`${now.slice(0, 8)}01`, i - n + 1));
