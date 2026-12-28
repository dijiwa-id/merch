"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { INCOME, ppnOf, rate, type Income, type Paid, type Tax } from "@/lib/tax";
import { rupiah } from "@/lib/types";
import { useAction } from "./actions";
import { Notice } from "./ui";

export function TaxForm({ tax }: { tax: Tax }) {
  const { busy, error, run } = useAction();
  const router = useRouter();
  const [t, setT] = useState(tax), [saved, setSaved] = useState(false);
  const set = (x: Partial<Tax>) => { setT({ ...t, ...x }); setSaved(false); }, full = t.num === t.den, ppn = ppnOf(1_000_000, { ...t, pkp: true });
  return (
    <form className="space-y-7" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("ops/settings/tax", "PUT", { pkp: t.pkp, rate: t.rate, base: full ? "1" : "11/12", income: t.income, income_rate: t.income_rate, withhold: t.withhold }); setSaved(true); router.refresh(); }); }}>
      <fieldset className="space-y-4"><legend className="mb-3 text-lg font-semibold">PPN</legend>
        <label className="flex items-start gap-3"><input type="checkbox" checked={t.pkp} onChange={(e) => set({ pkp: e.target.checked })} className="mt-0.5 size-5 shrink-0 accent-ink" /><span className="text-sm"><strong>Usaha ini sudah dikukuhkan sebagai PKP</strong><span className="mt-0.5 block text-ink-muted">Hanya PKP yang boleh memungut PPN. Kalau aktif, PPN ditambahkan ke semua harga pelanggan dan dirinci di invoice.</span></span></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block"><span className="label">Tarif PPN (%)</span><input type="number" min={0} max={25} step={0.01} required value={t.rate} onChange={(e) => set({ rate: +e.target.value })} className="field font-mono" /></label>
          <label className="block"><span className="label">Dasar pengenaan</span><select className="field" value={full ? "1" : "11/12"} onChange={(e) => set(e.target.value === "1" ? { num: 1, den: 1 } : { num: 11, den: 12 })}><option value="11/12">11/12 dari harga (barang dan jasa umum)</option><option value="1">Harga penuh (barang mewah)</option></select></label>
        </div>
        <p className="text-sm text-ink-muted">Contoh: harga {rupiah(1_000_000)}, PPN {rupiah(ppn)} (efektif {rate(ppn / 10_000)}), pelanggan membayar <strong className="text-ink">{rupiah(1_000_000 + ppn)}</strong>.</p>
      </fieldset>
      <fieldset className="space-y-4 border-t border-sand-200 pt-6"><legend className="float-left mb-3 w-full text-lg font-semibold">Pajak penghasilan usaha</legend>
        <div className="clear-both grid gap-4 sm:grid-cols-[1fr_160px]">
          <label className="block"><span className="label">Skema</span><select className="field" value={t.income} onChange={(e) => set({ income: e.target.value as Income })}>{Object.entries(INCOME).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="block"><span className="label">Tarif final (%)</span><input type="number" min={0} max={10} step={0.01} required disabled={t.income === "NONE"} value={t.income_rate} onChange={(e) => set({ income_rate: +e.target.value })} className="field font-mono" /></label>
        </div>
        <p className="text-sm text-ink-muted">Sejak PP 20 Tahun 2026, PT biasa dan CV tidak termasuk penerima tarif final 0,5%, kecuali yang masa pemakaian lamanya belum habis. Tanyakan ke akuntan kalau ragu.</p>
      </fieldset>
      <fieldset className="border-t border-sand-200 pt-6"><legend className="float-left mb-3 w-full text-lg font-semibold">Potongan PPh saat membayar pihak lain</legend>
        <label className="clear-both flex items-start gap-3"><input type="checkbox" checked={t.withhold} onChange={(e) => set({ withhold: e.target.checked })} className="mt-0.5 size-5 shrink-0 accent-ink" /><span className="text-sm"><strong>Usaha ini memotong PPh 21, 23, atau 4(2)</strong><span className="mt-0.5 block text-ink-muted">Isian potongan muncul saat mencatat pembelian dan biaya. Umumnya berlaku untuk badan usaha, bukan orang pribadi.</span></span></label>
      </fieldset>
      {error && <Notice>{error}</Notice>}{saved && <Notice tone="ok">Tersimpan. Berlaku untuk pesanan yang belum dikunci dan pembayaran kredit berikutnya.</Notice>}
      <button className="btn" disabled={busy}>{busy ? "Menyimpan…" : "Simpan pengaturan pajak"}</button>
    </form>
  );
}

/** PPh final dicatat sebagai utang bulan itu, setoran PPN dan PPh potongan langsung mengurangi kas. */
export function RecordTax({ category, month, amount, name, date, due }: { category: keyof Paid; month: string; amount: number; name: string; date: string; due?: string }) {
  const { busy, error, run } = useAction();
  const router = useRouter();
  const ask = due ? `Catat ${name} sebesar ${rupiah(amount)} sebagai utang? Tandai lunas di tab Transaksi setelah disetor.` : `Setoran ${name} sebesar ${rupiah(amount)} sudah dibayar? Dicatat dengan tanggal hari ini.`;
  return <span className="block"><button className="py-1 text-xs font-semibold text-amber underline underline-offset-4" disabled={busy} onClick={() => confirm(ask) && run(async () => { await api("ops/bills", "POST", { category, period: month, amount, date, paid: !due, due_date: due }); router.refresh(); })}>{due ? "Catat utang" : "Catat setoran"}</button>{error && <span role="alert" className="block text-xs text-bad">{error}</span>}</span>;
}

export function TaxInvoiceNumber({ id, value, name }: { id: string; value: string | null; name: string }) {
  const { busy, error, run } = useAction();
  const [saved, setSaved] = useState(false);
  return <form className="flex items-center gap-2" onChange={() => setSaved(false)} onSubmit={(e) => { e.preventDefault(); const number = String(new FormData(e.currentTarget).get("number")); run(async () => { await api(`ops/payments/${id}/tax-invoice`, "PUT", { number }); setSaved(true); }); }}>
    <input name="number" defaultValue={value ?? ""} aria-label={`Nomor faktur pajak ${name}`} inputMode="numeric" maxLength={24} placeholder="17 angka" className="field !w-44 !py-1.5 font-mono text-xs" /><button className="btn-line !py-1.5" disabled={busy}>{saved ? "Tersimpan" : "Simpan"}</button>{error && <span role="alert" className="text-xs text-bad">{error}</span>}</form>;
}
