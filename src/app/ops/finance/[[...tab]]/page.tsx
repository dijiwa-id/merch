import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { PrintButton } from "@/components/actions";
import { BillActions, BillForm, CloseCost } from "@/components/finance";
import { Badge, Notice, Shell, Tabs, Wordmark } from "@/components/ui";
import { RecordTax, TaxInvoiceNumber } from "@/components/tax";
import { PeriodBar, Sheet, Stat, money, range } from "@/components/report";
import { ACCOUNTS, CATEGORIES, FLOWS, FLOW_GROUPS, pct, periodOf, profit, rowsOf, type Period } from "@/lib/accounts";
import { listBills } from "@/lib/bills";
import { query } from "@/lib/db";
import { JOURNAL_LIMIT, balanceSheet, balances, cashFlow, journal, orderCosts, syncLedger } from "@/lib/ledger";
import { today } from "@/lib/pricing";
import { NO_TAX, PKP_LIMIT, PPH, baseOf, rate } from "@/lib/tax";
import { getTax, taxInvoices, taxReport } from "@/lib/taxes";
import { can } from "@/lib/roles";
import { staffPage } from "@/lib/session";
import { rupiah, tanggal } from "@/lib/types";

export const metadata = { title: "Keuangan" };
type Query = Record<string, string | undefined>;
const BASE = "/ops/finance";
const Table = ({ head, children, min = "min-w-3xl" }: { head: string[]; children: React.ReactNode; min?: string }) => <div className="card overflow-x-auto"><table className={`w-full ${min} text-sm`}><thead className="border-b border-sand-200 bg-sand-50"><tr>{head.map((h, i) => <th key={i} className="th">{h}</th>)}</tr></thead><tbody className="divide-y divide-sand-200">{children}</tbody></table></div>;
const Paper = ({ title, when, children }: { title: string; when: string; children: React.ReactNode }) => (
  <section className="card mx-auto max-w-3xl p-5 sm:p-9"><div className="mb-4 hidden print:block"><Wordmark /></div><h2 className="font-serif text-3xl font-semibold">{title}</h2><p className="mt-1 text-sm text-ink-muted">{when}</p>{children}</section>
);

const masa = (m: string) => new Date(`${m}-01`).toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });

async function Transactions({ p, q, edit }: { p: Period; q: Query; edit: boolean }) {
  const [tax, bills, costs, vendors, skus] = await Promise.all([getTax(), listBills(p), orderCosts("OPEN"), query<{ v: string }>("SELECT DISTINCT v FROM (SELECT vendor AS v FROM bills UNION SELECT vendor FROM skus) x WHERE v<>'' ORDER BY v"), query<{ id: string; name: string; vendor: string; base_hpp: number }>("SELECT id,name,vendor,base_hpp FROM skus WHERE stock IS NOT NULL ORDER BY name")]);
  return <>
    {edit && <section className="card mb-5 p-5 sm:p-7"><h2 className="font-serif text-2xl font-semibold">Catat transaksi</h2><p className="mb-5 mt-1 max-w-2xl text-sm text-ink-muted">Pembelian dari vendor, biaya usaha, dan modal. Pembayaran pelanggan, pemakaian stok, dan penjualan dijurnal otomatis.</p>
      <BillForm tax={tax} today={today()} vendors={vendors.map((x) => x.v)} orders={costs.map((o) => ({ id: o.id, name: `${o.order_number}, ${o.contact_name ?? ""}` }))} skus={skus} order={costs.some((o) => o.id === q.order) ? q.order : ""} /></section>}
    <PeriodBar path={BASE} period={p} />
    {bills.length === 0 ? <p className="card p-10 text-center text-sm text-ink-muted">Belum ada transaksi yang dicatat di periode ini.</p> : <Table head={["Tanggal", "Transaksi", "Vendor", "Nominal", "Status", ""]}>{bills.map((b) => (
      <tr key={b.id} className={b.void_on ? "text-ink-soft" : ""}><td className="td whitespace-nowrap">{tanggal(b.date)}</td><td className="td"><span className="font-semibold">{CATEGORIES[b.category].label}</span><span className="block text-xs text-ink-soft">{[b.sku_name && `${b.qty} pcs ${b.sku_name}`, b.order_number, b.period && `masa ${masa(b.period)}`, b.ref, b.note].filter(Boolean).join(", ")}</span></td><td className="td">{b.vendor || "-"}</td><td className={`td whitespace-nowrap font-mono ${b.void_on ? "line-through" : ""}`}>{rupiah(b.payable)}{b.payable !== b.amount && <span className="block font-sans text-xs text-ink-soft">{[rupiah(b.amount), b.ppn && `PPN ${rupiah(b.ppn)}`, b.pph && `potong ${PPH[b.pph_kind!].label.split(" (")[0]} ${rupiah(b.pph)}`].filter(Boolean).join(", ")}</span>}</td>
        <td className="td whitespace-nowrap">{b.void_on ? "Dibatalkan" : b.paid_on ? <span className="font-semibold text-ok">Selesai</span> : <span className={`font-semibold ${b.due_date! < today() ? "text-bad" : "text-amber"}`}>Tempo {tanggal(b.due_date!)}</span>}</td><td className="td text-right">{edit && !b.void_on && <BillActions id={b.id} open={!b.paid_on} name={CATEGORIES[b.category].label.toLowerCase()} />}</td></tr>))}</Table>}
  </>;
}

async function ProfitLoss({ p }: { p: Period }) {
  const [cur, was] = await Promise.all([balances(p.from, p.to), balances(p.before.from, p.before.to)]), a = profit(cur), b = profit(was);
  const rows = (prefix: string, sign: 1 | -1, show: 1 | -1) => [...new Set([...rowsOf(cur, prefix, sign), ...rowsOf(was, prefix, sign)].map((r) => r.account))].sort().map((k) => ({ name: ACCOUNTS[k]!, values: [show * sign * (cur[k] ?? 0), show * sign * (was[k] ?? 0)] }));
  return <><PeriodBar path={`${BASE}/laba-rugi`} period={p}><PrintButton>Cetak / PDF</PrintButton></PeriodBar>
    <Paper title="Laporan laba rugi" when={range(p)}><div className="overflow-x-auto"><table className="mt-2 w-full text-sm"><thead><tr className="text-xs text-ink-muted"><th /><th className="py-2 pl-4 text-right font-semibold">Periode ini</th><th className="py-2 pl-4 text-right font-semibold">Sebelumnya</th></tr></thead>
      <Sheet cols={2} title="Pendapatan" rows={rows("4", -1, 1)} total={{ name: "Total pendapatan", values: [a.revenue, b.revenue] }} />
      <Sheet cols={2} title="Harga pokok penjualan" rows={rows("5", 1, -1)} total={{ name: "Laba kotor", values: [a.gross, b.gross] }} />
      <Sheet cols={2} title="Biaya usaha" rows={rows("6", 1, -1)} total={{ name: "Laba sebelum pajak", values: [a.before, b.before] }} />
      <Sheet cols={2} rows={rows("7", 1, -1)} total={{ name: "Laba bersih", values: [a.net, b.net], strong: true }} /></table></div>
      <p className="mt-4 text-xs leading-relaxed text-ink-soft">Margin kotor {pct(a.gross, a.revenue)}, margin bersih {pct(a.net, a.revenue)}. Pembanding: {range(p.before)}. Penjualan diakui saat barang dikirim; kredit AI saat dibeli.</p></Paper></>;
}

async function Balance({ q }: { q: Query }) {
  const now = today(), to = periodOf({ p: "custom", from: "2000-01-01", to: q.to }, now), at = to.id === "custom" && to.to < now ? to.to : now, s = await balanceSheet(at);
  const rows = (r: [string, number][]) => r.filter(([, n]) => Math.round(n)).map(([name, n]) => ({ name, values: [n] }));
  return <><form className="mb-5 flex flex-wrap items-center gap-2 print:hidden"><label className="flex items-center gap-3 text-sm font-semibold">Per tanggal<input type="date" name="to" required defaultValue={at} max={now} className="field !w-auto !py-1.5 font-mono" /></label><button className="btn-line">Terapkan</button><PrintButton>Cetak / PDF</PrintButton></form>
    <Paper title="Neraca" when={`Per ${tanggal(at)}`}><table className="mt-2 w-full text-sm">
      <Sheet title="Aset" rows={rows(s.assets)} total={{ name: "Total aset", values: [s.totals.assets], strong: true }} />
      <Sheet title="Kewajiban" rows={rows(s.debts)} total={{ name: "Total kewajiban", values: [s.totals.debts] }} />
      <Sheet title="Modal" rows={rows(s.equity)} total={{ name: "Total modal", values: [s.totals.equity] }} />
      <Sheet rows={[]} total={{ name: "Total kewajiban dan modal", values: [s.totals.debts + s.totals.equity], strong: true }} /></table>
      <div className="mt-5"><Notice tone={s.balanced ? "ok" : "bad"}>{s.balanced ? "Seimbang: aset sama dengan kewajiban ditambah modal." : "Tidak seimbang. Jangan pakai laporan ini sampai penyebabnya ditemukan."}</Notice></div></Paper></>;
}

async function CashFlow({ p }: { p: Period }) {
  const c = await cashFlow(p.from, p.to);
  return <><PeriodBar path={`${BASE}/arus-kas`} period={p}><PrintButton>Cetak / PDF</PrintButton></PeriodBar>
    <Paper title="Laporan arus kas" when={range(p)}><table className="mt-2 w-full text-sm">
      {FLOW_GROUPS.map(([title, keys]) => <Sheet key={title} title={title} rows={keys.filter((k) => c.flows[k]).map((k) => ({ name: FLOWS[k], values: [c.flows[k]!] }))} total={{ name: `Kas bersih, ${title.toLowerCase()}`, values: [keys.reduce((n, k) => n + (c.flows[k] ?? 0), 0)] }} />)}
      <Sheet rows={[{ name: "Kenaikan (penurunan) kas", values: [c.change] }, { name: "Kas awal periode", values: [c.open] }]} total={{ name: "Kas akhir periode", values: [c.close], strong: true }} /></table>
      <p className="mt-4 text-xs text-ink-soft">Pembayaran pelanggan dicatat penuh sebelum potongan Midtrans; catat potongannya sebagai biaya payment gateway.</p></Paper></>;
}

async function PerOrder({ p, edit }: { p: Period; edit: boolean }) {
  const [open, sold] = await Promise.all([orderCosts("OPEN"), orderCosts(p)]);
  const price = sold.reduce((n, o) => n + o.total_price, 0), cost = sold.reduce((n, o) => n + (o.cost_closed_on ? o.actual : o.total_cost), 0);
  return <>
    <h2 className="font-serif text-2xl font-semibold">Biaya yang belum ditutup</h2><p className="mb-4 mt-1 max-w-3xl text-sm text-ink-muted">Biaya standar dihitung dari harga dasar saat proof dikunci. Catat nota vendor tiap pesanan, lalu tutup biayanya setelah dikirim atau dibatalkan supaya labanya memakai biaya sebenarnya.</p>
    {open.length === 0 ? <p className="card mb-8 p-10 text-center text-sm text-ink-muted">Semua biaya pesanan sudah ditutup.</p> : <div className="mb-8"><Table head={["Pesanan", "Tahap", "Biaya standar", "Sudah dicatat", "Selisih", ""]}>{open.map((o) => <tr key={o.id}><td className="td"><Link href={`/ops/orders/${o.id}`} className="font-mono font-semibold text-amber underline underline-offset-4">{o.order_number}</Link><span className="block text-xs text-ink-soft">{o.contact_name}</span></td><td className="td"><Badge status={o.status} /></td><td className="td whitespace-nowrap font-mono">{rupiah(o.total_cost)}</td><td className="td whitespace-nowrap font-mono">{rupiah(o.actual)}</td><td className="td whitespace-nowrap font-mono">{money(o.total_cost - o.actual)}</td>
      <td className="td text-right">{edit && <span className="inline-flex flex-wrap justify-end gap-x-4"><Link href={`${BASE}?order=${o.id}`} className="py-1 text-sm font-semibold text-amber underline underline-offset-4">Catat nota</Link>{(o.sent || o.status === "CANCELLED") && <CloseCost id={o.id} name={o.order_number} gap={o.actual - o.total_cost} />}</span>}</td></tr>)}</Table></div>}
    <h2 className="mb-4 font-serif text-2xl font-semibold">Laba per pesanan</h2><PeriodBar path={`${BASE}/laba-pesanan`} period={p} />
    {sold.length === 0 ? <p className="card p-10 text-center text-sm text-ink-muted">Belum ada pesanan yang dikirim di periode ini.</p> : <><Table head={["Pesanan", "Dikirim", "Penjualan", "Biaya", "Laba kotor", "Margin"]}>{sold.map((o) => { const c = o.cost_closed_on ? o.actual : o.total_cost, g = o.total_price - c; return <tr key={o.id}><td className="td"><Link href={`/ops/orders/${o.id}`} className="font-mono font-semibold text-amber underline underline-offset-4">{o.order_number}</Link><span className="block text-xs text-ink-soft">{o.contact_name}</span></td><td className="td whitespace-nowrap">{tanggal(o.sent!)}</td><td className="td whitespace-nowrap font-mono">{rupiah(o.total_price)}</td><td className="td whitespace-nowrap font-mono">{rupiah(c)}<span className="block font-sans text-xs text-ink-soft">{o.cost_closed_on ? "Biaya sebenarnya" : "Biaya standar"}</span></td><td className={`td whitespace-nowrap font-mono font-semibold ${g < 0 ? "text-bad" : ""}`}>{money(g)}</td><td className="td font-mono">{pct(g, o.total_price)}</td></tr>; })}</Table>
      <p className="mt-3 text-sm">Total laba kotor <strong className="font-mono">{money(price - cost)}</strong> dari penjualan <span className="font-mono">{rupiah(price)}</span>, margin {pct(price - cost, price)}.</p></>}
  </>;
}

async function Journal({ p, q }: { p: Period; q: Query }) {
  const account = q.account && q.account in ACCOUNTS ? q.account : null, all = await journal(p.from, p.to, account, JOURNAL_LIMIT + 1), rows = all.slice(0, JOURNAL_LIMIT), extra = account ? `&account=${account}` : "";
  return <><PeriodBar path={`${BASE}/jurnal`} period={p} extra={extra}><a href={`/api/v1/ops/journal?p=custom&from=${p.from}&to=${p.to}${extra}`} download className="btn-line">Unduh CSV</a></PeriodBar>
    <form className="mb-5 flex flex-wrap gap-2"><input type="hidden" name="p" value="custom" /><input type="hidden" name="from" value={p.from} /><input type="hidden" name="to" value={p.to} /><select name="account" aria-label="Akun" defaultValue={account ?? ""} className="field !w-auto max-w-full"><option value="">Semua akun</option>{Object.entries(ACCOUNTS).map(([k, n]) => <option key={k} value={k}>{k} {n}</option>)}</select><button className="btn-line">Tampilkan akun</button></form>
    {rows.length === 0 ? <p className="card p-10 text-center text-sm text-ink-muted">Belum ada jurnal di periode ini.</p> : <Table min="min-w-4xl" head={["Nomor", "Tanggal", "Keterangan", "Akun", "Debit", "Kredit"]}>{rows.map((r, i) => { const same = rows[i - 1]?.id === r.id; return <tr key={i} className={same ? "!border-t-0" : ""}><td className="td !py-2 whitespace-nowrap font-mono text-xs">{!same && `JU-${String(r.id).padStart(6, "0")}`}</td><td className="td !py-2 whitespace-nowrap">{!same && tanggal(r.date)}</td><td className="td !py-2">{!same && r.memo}</td><td className={`td !py-2 ${r.credit ? "!pl-10" : ""}`}><span className="font-mono text-xs text-ink-soft">{r.account}</span> {ACCOUNTS[r.account]}</td><td className="td !py-2 whitespace-nowrap text-right font-mono">{r.debit ? rupiah(r.debit) : ""}</td><td className="td !py-2 whitespace-nowrap text-right font-mono">{r.credit ? rupiah(r.credit) : ""}</td></tr>; })}</Table>}
    {all.length > JOURNAL_LIMIT && <p className="mt-3 text-sm text-ink-muted">Menampilkan {JOURNAL_LIMIT} baris terbaru. Unduh CSV untuk semuanya.</p>}</>;
}

async function Taxes({ q, edit, rules }: { q: Query; edit: boolean; rules: boolean }) {
  const now = today(), { tax, rows, open } = await taxReport(now), years = [...new Set(rows.map((r) => r.month.slice(0, 4)))].reverse(), year = years.includes(q.year ?? "") ? q.year! : years[0]!;
  const list = rows.filter((r) => r.month.startsWith(year)).reverse(), invoices = await taxInvoices(year), sales = list.reduce((n, r) => n + r.sales, 0), late = open.filter((o) => o.due < now), closed = (m: string) => m < now.slice(0, 7);
  const end = (m: string) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).toISOString().slice(0, 10);
  return <>
    <div className="mb-5 flex flex-wrap items-center gap-3 print:hidden">{years.map((y) => <Link key={y} href={`${BASE}/pajak?year=${y}`} aria-current={y === year ? "true" : undefined} className="rounded-full border border-sand-300 bg-white px-4 py-2 text-sm font-medium aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-white">{y}</Link>)}{rules && <Link href="/ops/settings/tax" className="btn-line">Pengaturan pajak</Link>}<PrintButton>Cetak / PDF</PrintButton></div>
    <div className="mb-5 space-y-3">
      {!tax.pkp && tax.income === "NONE" && <Notice tone="warn">Pajak belum diatur: usaha tercatat bukan PKP dan PPh tidak dihitung otomatis. Sesuaikan di Pengaturan pajak.</Notice>}
      {!tax.pkp && sales >= PKP_LIMIT * 0.8 && <Notice tone={sales > PKP_LIMIT ? "bad" : "warn"}>Omzet {year} sudah {pct(sales, PKP_LIMIT)} dari batas {rupiah(PKP_LIMIT)}. Di atas batas itu usaha wajib menjadi PKP.</Notice>}
      {late.length > 0 && <Notice>Lewat jatuh tempo: {late.map((o) => `${o.label} ${masa(o.month)} ${rupiah(o.amount)}`).join("; ")}.</Notice>}
    </div>
    <dl className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label={`Omzet ${year}`} value={rupiah(sales)} note={`${pct(sales, PKP_LIMIT)} dari batas wajib PKP`} />
      <Stat label="Belum disetor" value={rupiah(open.reduce((n, o) => n + o.amount, 0))} bad={late.length > 0} note="Masa pajak yang sudah lewat" />
      <Stat label="Status PPN" value={tax.pkp ? "PKP" : "Bukan PKP"} note={tax.pkp ? `${rate(tax.rate)} dari ${tax.num === tax.den ? "harga penuh" : `${tax.num}/${tax.den} harga`}` : "Tidak memungut PPN"} />
      <Stat label="PPh usaha" value={tax.income === "NONE" ? "Manual" : `Final ${rate(tax.income_rate)}`} note={tax.income === "FINAL_OP" ? "Omzet Rp 500 juta pertama bebas" : tax.income === "FINAL" ? "Dari seluruh omzet" : "Dihitung akuntan"} />
    </dl>
    <h2 className="mb-4 font-serif text-2xl font-semibold">Rekap per masa pajak</h2>
    <Table min="min-w-5xl" head={["Masa", "Omzet", "PPN keluaran", "PPN masukan", "PPN harus disetor", "PPh final", "PPh yang dipotong"]}>{list.map((r) => {
      const due = (category: "PPN_PAY" | "PPH_PAY" | "PPH_FINAL", total: number, left: number, day: string, name: string) => <><span className="font-mono">{rupiah(total)}</span>{total > 0 && (left <= 0 ? <span className="block text-xs font-semibold text-ok">Sudah dicatat</span> : <><span className={`block text-xs ${day < now ? "font-semibold text-bad" : "text-ink-soft"}`}>{left < total && `Kurang ${rupiah(left)}, `}{closed(r.month) ? "paling lambat" : "setelah bulan berakhir, paling lambat"} {tanggal(day)}</span>{edit && closed(r.month) && <span className="print:hidden"><RecordTax category={category} month={r.month} amount={left} name={`${name} masa ${masa(r.month)}`} date={category === "PPH_FINAL" ? end(r.month) : now} due={category === "PPH_FINAL" ? day : undefined} /></span>}</>)}</>;
      return <tr key={r.month} className="align-top"><td className="td whitespace-nowrap font-semibold">{masa(r.month)}</td><td className="td whitespace-nowrap font-mono">{rupiah(r.sales)}</td><td className="td whitespace-nowrap font-mono">{rupiah(r.out)}</td><td className="td whitespace-nowrap font-mono">{rupiah(r.in)}</td>
        <td className="td">{due("PPN_PAY", r.ppn, r.left.ppn, r.due.ppn, "PPN")}{r.carry > 0 && <span className="block text-xs text-ink-soft">Lebih bayar {rupiah(r.carry)}, dikompensasikan</span>}</td><td className="td">{due("PPH_FINAL", r.income, r.left.income, r.due.pph, "PPh final")}</td><td className="td">{due("PPH_PAY", r.held, r.left.held, r.due.pph, "PPh yang dipotong")}</td></tr>; })}</Table>
    <div className="mb-4 mt-8 flex flex-wrap items-center justify-between gap-3"><h2 className="font-serif text-2xl font-semibold">PPN keluaran per pembayaran</h2>{invoices.length > 0 && <a href={`/api/v1/ops/tax-invoices?year=${year}`} download className="btn-line print:hidden">Unduh CSV</a>}</div>
    {invoices.length === 0 ? <p className="card p-10 text-center text-sm text-ink-muted">Belum ada pembayaran dengan PPN di {year}.</p> : <Table min="min-w-5xl" head={["Tanggal", "Invoice", "Pembeli", "Sebelum PPN", "DPP nilai lain", "PPN", "Nomor faktur pajak"]}>{invoices.map((p) => <tr key={p.id}><td className="td whitespace-nowrap">{tanggal(p.day)}</td><td className="td whitespace-nowrap font-mono text-xs">{p.kind === "CREDIT" ? "Kredit AI" : <Link href={`/invoice/${p.id}`} className="font-semibold text-amber underline underline-offset-4">INV-{p.gateway_id}</Link>}</td><td className="td">{p.name ?? "-"}{p.npwp && <span className="block font-mono text-xs text-ink-soft">{p.npwp}</span>}{p.cancelled && <span className="block text-xs font-semibold text-bad">Pesanan dibatalkan, batalkan juga faktur pajaknya</span>}</td><td className="td whitespace-nowrap font-mono">{rupiah(p.amount - p.ppn)}</td><td className="td whitespace-nowrap font-mono">{rupiah(baseOf(p.amount - p.ppn, p.tax ?? NO_TAX))}</td><td className="td whitespace-nowrap font-mono">{rupiah(p.ppn)}</td><td className="td">{edit ? <TaxInvoiceNumber id={p.id} value={p.tax_invoice} name={`INV-${p.gateway_id}`} /> : p.tax_invoice ?? "-"}</td></tr>)}</Table>}
    <p className="mt-4 max-w-3xl text-xs leading-relaxed text-ink-soft">Angka ini bahan untuk SPT, bukan pengganti pelaporan. Faktur pajak dan setoran tetap dibuat di Coretax DJP, lalu nomornya dicatat di sini.</p>
  </>;
}

const TABS = { "": ["Transaksi", Transactions], "laba-rugi": ["Laba rugi", ProfitLoss], neraca: ["Neraca", Balance], "arus-kas": ["Arus kas", CashFlow], "laba-pesanan": ["Laba per pesanan", PerOrder], pajak: ["Pajak", Taxes], jurnal: ["Jurnal", Journal] } as const;
export default async function Finance({ params, searchParams }: { params: Promise<{ tab?: string[] }>; searchParams: Promise<Query> }) {
  const me = await staffPage("finance");
  const id = (await params).tab?.join("/") ?? "", q = await searchParams;
  if (!Object.hasOwn(TABS, id)) notFound();
  await syncLedger();
  const Tab = TABS[id as keyof typeof TABS][1], href = (k: string) => (k ? `${BASE}/${k}` : BASE);
  return <Shell title="Keuangan" staff={me} meta="Pembukuan berpasangan yang terisi dari pesanan, pembayaran, stok, dan transaksi yang Anda catat."><div className="print:hidden"><Tabs label="Laporan keuangan" current={href(id)} tabs={Object.entries(TABS).map(([k, [label]]) => ({ href: href(k), label }))} /></div><Tab p={periodOf(q, today())} q={q} edit={can(me, "finance:edit")} rules={can(me, "settings")} /></Shell>;
}
