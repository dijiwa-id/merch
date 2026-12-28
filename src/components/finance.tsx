"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CATEGORIES, category, taxed, type CategoryId } from "@/lib/accounts";
import { api } from "@/lib/api";
import { PPH, ppnOf, type PphKind, type Tax } from "@/lib/tax";
import { rupiah } from "@/lib/types";
import { useAction } from "./actions";
import { Notice } from "./ui";

type Pick = { id: string; name: string };
const GROUPS = [...new Set(Object.values(CATEGORIES).map((c) => c.group))];

/** `only`: kategori yang sudah pasti, misalnya barang masuk dari halaman produk. */
export function BillForm({ tax, today, vendors, orders = [], skus = [], order = "", only, sku }: { tax: Tax; today: string; vendors: string[]; orders?: Pick[]; skus?: (Pick & { vendor: string; base_hpp: number })[]; order?: string; only?: "STOCK"; sku?: Pick & { vendor: string; base_hpp: number } }) {
  const { busy, error, run } = useAction();
  const router = useRouter();
  const [kind, setKind] = useState<CategoryId>(only ?? (order ? "ORDER" : "SUPPLIES"));
  const [paid, setPaid] = useState(true), [done, setDone] = useState(""), [n, setN] = useState(0);
  const [item, setItem] = useState(sku), [qty, setQty] = useState(""), [unit, setUnit] = useState(sku ? String(sku.base_hpp) : "");
  const [sum, setSum] = useState(""), [vat, setVat] = useState(false), [pph, setPph] = useState<PphKind | "">("");
  const [ppnText, setPpn] = useState(""), [pphText, setCut] = useState("");
  const c = category(kind), stock = kind === "STOCK", base = stock ? +qty * +unit : +sum, extra = taxed(c), bought = c.group === "Pengadaan";
  // Saran mengikuti nominal sampai admin mengetik angkanya sendiri dari faktur.
  const ppn = extra && tax.pkp && vat ? (ppnText === "" ? ppnOf(base, tax) : +ppnText) : 0, cut = extra && tax.withhold && pph ? (pphText === "" ? Math.round((base * (PPH[pph].rate ?? 0)) / 100) : +pphText) : 0;
  const choose = (id: string) => { const s = skus.find((x) => x.id === id); setItem(s); setUnit(s ? String(s.base_hpp) : ""); };
  return (
    <form key={n} className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.currentTarget)), number = (v: unknown) => Number(v || 0);
      setDone("");
      run(async () => {
        await api("ops/bills", "POST", { ...f, category: kind, sku_id: item?.id, amount: number(f.amount), ppn, pph: cut, pph_kind: pph || undefined, qty: number(f.qty), unit_cost: number(f.unit_cost), paid });
        setDone("Tercatat, dan jurnalnya sudah dibuat."); setQty(""); setUnit(sku ? String(sku.base_hpp) : ""); setItem(sku); setPaid(true); setSum(""); setVat(false); setPph(""); setPpn(""); setCut(""); setN(n + 1); router.refresh();
      });
    }}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {!only && <label className="block"><span className="label">Kategori</span><select className="field" value={kind} onChange={(e) => setKind(e.target.value as CategoryId)}>{GROUPS.map((g) => <optgroup key={g} label={g}>{Object.entries(CATEGORIES).filter(([, x]) => x.group === g).map(([id, x]) => <option key={id} value={id}>{x.label}</option>)}</optgroup>)}</select></label>}
        <label className="block"><span className="label">Tanggal nota</span><input name="date" type="date" required defaultValue={today} max={today} className="field font-mono" /></label>
        {kind === "ORDER" && <label className="block"><span className="label">Pesanan</span><select name="order_id" required defaultValue={order} className="field"><option value="">Pilih pesanan</option>{orders.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
        {stock && !only && <label className="block"><span className="label">Produk</span><select required value={item?.id ?? ""} onChange={(e) => choose(e.target.value)} className="field"><option value="">Pilih produk yang stoknya dilacak</option>{skus.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
        <label className="block"><span className="label">{bought ? "Vendor" : "Pihak (opsional)"}</span><input key={item?.id} name="vendor" list="daftar-vendor" required={bought} minLength={2} maxLength={80} defaultValue={item?.vendor} autoComplete="off" className="field" /></label>
        {stock ? <>
          <label className="block"><span className="label">Jumlah (pcs)</span><input name="qty" type="number" min={1} max={1_000_000} required value={qty} onChange={(e) => setQty(e.target.value)} className="field font-mono" /></label>
          <label className="block"><span className="label">Harga beli (Rp per pcs{vat && ", sebelum PPN"})</span><input name="unit_cost" type="number" min={1} max={100_000_000} required value={unit} onChange={(e) => setUnit(e.target.value)} className="field font-mono" /></label>
        </> : <label className="block"><span className="label">Nominal (Rp{vat && extra && ", sebelum PPN"})</span><input name="amount" type="number" min={1} max={100_000_000_000} required value={sum} onChange={(e) => setSum(e.target.value)} className="field font-mono" /></label>}
        {c.period && <label className="block"><span className="label">Masa pajak</span><input name="period" type="month" required max={today.slice(0, 7)} className="field font-mono" /></label>}
        <label className="block"><span className="label">Nomor nota (opsional)</span><input name="ref" maxLength={60} className="field" /></label>
        <label className="block"><span className="label">Keterangan (opsional)</span><input name="note" maxLength={200} className="field" /></label>
        {!c.contra && !paid && <label className="block"><span className="label">Jatuh tempo</span><input name="due_date" type="date" required className="field font-mono" /></label>}
      </div>
      <datalist id="daftar-vendor">{vendors.map((v) => <option key={v} value={v} />)}</datalist>
      {extra && (tax.pkp || tax.withhold) && <div className="grid items-end gap-4 border-t border-sand-200 pt-4 sm:grid-cols-2 xl:grid-cols-3">
        {tax.pkp && <label className="flex items-center gap-3 pb-3 text-sm font-semibold"><input type="checkbox" checked={vat} onChange={(e) => setVat(e.target.checked)} className="size-5 shrink-0 accent-ink" />Ada faktur pajak dari vendor</label>}
        {tax.pkp && vat && <><label className="block"><span className="label">PPN (Rp)</span><input type="number" min={1} required value={ppnText === "" ? ppn || "" : ppnText} onChange={(e) => setPpn(e.target.value)} className="field font-mono" /></label><label className="block"><span className="label">Nomor faktur pajak</span><input name="tax_invoice" required inputMode="numeric" maxLength={24} className="field font-mono" /></label></>}
        {tax.withhold && <label className="block"><span className="label">Potong PPh</span><select className="field" value={pph} onChange={(e) => { setPph(e.target.value as PphKind | ""); setCut(""); }}><option value="">Tidak dipotong</option>{Object.entries(PPH).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>}
        {tax.withhold && pph && <label className="block"><span className="label">Potongan (Rp)</span><input type="number" min={1} required value={pphText === "" ? cut || "" : pphText} onChange={(e) => setCut(e.target.value)} className="field font-mono" /></label>}
      </div>}
      {!c.contra && <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="size-5 shrink-0 accent-ink" />Sudah dibayar</label>}
      {base > 0 && (stock || ppn > 0 || cut > 0) && <p className="text-sm">{(ppn > 0 || cut > 0) && <span className="text-ink-muted">{rupiah(base)}{ppn > 0 && ` + PPN ${rupiah(ppn)}`}{cut > 0 && ` - PPh ${rupiah(cut)}`} = </span>}Dibayar <strong className="font-mono">{rupiah(base + ppn - cut)}</strong></p>}
      {error && <Notice>{error}</Notice>}{done && <Notice tone="ok">{done}</Notice>}
      <button className="btn" disabled={busy}>{busy ? "Menyimpan…" : only ? "Catat barang masuk" : "Catat transaksi"}</button>
    </form>
  );
}

export function BillActions({ id, open, name }: { id: string; open: boolean; name: string }) {
  const { busy, error, run } = useAction();
  const router = useRouter();
  const go = (action: string, ask: string) => confirm(ask) && run(async () => { await api(`ops/bills/${id}`, "PATCH", { action }); router.refresh(); });
  return (
    <span className="inline-flex flex-col items-end gap-1"><span className="flex gap-4 text-sm font-semibold">
      {open && <button className="py-1 text-amber underline underline-offset-4" disabled={busy} onClick={() => go("pay", `Tandai ${name} lunas hari ini?`)}>Bayar</button>}
      <button className="py-1 text-ink-muted underline underline-offset-4" disabled={busy} onClick={() => go("void", `Batalkan ${name}? Jurnal balik dibuat dengan tanggal hari ini.`)}>Batalkan</button></span>
      {error && <span role="alert" className="max-w-64 text-xs text-bad">{error}</span>}</span>
  );
}

export function CloseCost({ id, name, gap }: { id: string; name: string; gap: number }) {
  const { busy, error, run } = useAction();
  const router = useRouter();
  const effect = gap === 0 ? "Tidak ada selisih." : `Selisih ${rupiah(Math.abs(gap))} akan ${gap > 0 ? "mengurangi" : "menambah"} laba.`;
  return <span className="inline-flex flex-col items-end gap-1"><button className="py-1 text-sm font-semibold text-amber underline underline-offset-4" disabled={busy} onClick={() => confirm(`Semua nota vendor ${name} sudah dicatat? ${effect} Ini tidak bisa dibuka lagi.`) && run(async () => { await api(`ops/orders/${id}/close-cost`); router.refresh(); })}>Tutup biaya</button>{error && <span role="alert" className="text-xs text-bad">{error}</span>}</span>;
}
