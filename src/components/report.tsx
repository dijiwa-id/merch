import Link from "@/components/Link";
import { PERIODS, type Period } from "@/lib/accounts";
import { rupiah, tanggal } from "@/lib/types";
import { Tabs } from "./ui";

export const DashTabs = ({ current }: { current: string }) => <Tabs label="Dashboard" current={current} tabs={[{ href: "/ops/overview", label: "Ringkasan bisnis" }, { href: "/ops/overview/finance", label: "Keuangan" }, { href: "/ops/overview/operations", label: "Operasional" }]} />;

/** Satu baris saringan di atas laporan; alamatnya bisa disimpan atau dibagikan. */
export const PeriodBar = ({ path, period, extra = "", children }: { path: string; period: Period; extra?: string; children?: React.ReactNode }) => (
  <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3 print:hidden">
    <nav aria-label="Periode" className="flex flex-wrap gap-1.5">{(["month", "last", "quarter", "year"] as const).map((p) => <Link key={p} href={`${path}?p=${p}${extra}`} aria-current={period.id === p ? "true" : undefined} className="rounded-full border border-sand-300 bg-white px-4 py-2 text-sm font-medium transition-colors hover:border-ink-soft aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-white">{PERIODS[p]}</Link>)}</nav>
    <form className="flex flex-wrap items-center gap-2" action={path}><input type="hidden" name="p" value="custom" />{extra && [...new URLSearchParams(extra.slice(1))].map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <input type="date" name="from" aria-label="Dari tanggal" required defaultValue={period.from} className="field !w-auto !py-1.5 font-mono" /><input type="date" name="to" aria-label="Sampai tanggal" required defaultValue={period.to} className="field !w-auto !py-1.5 font-mono" /><button className="btn-line">Terapkan</button></form>
    {children}
  </div>
);
export const range = (p: { from: string; to: string }) => `${tanggal(p.from)} sampai ${tanggal(p.to)}`;

/** `was`: nilai periode pembanding. `up`: naik berarti baik. */
export function Stat({ label, value, note, now, was, up = true, bad }: { label: string; value: string; note?: React.ReactNode; now?: number; was?: number; up?: boolean; bad?: boolean }) {
  const diff = now !== undefined && was ? ((now - was) / Math.abs(was)) * 100 : null, good = diff !== null && diff > 0 === up;
  return (
    <div className="card !rounded-3xl p-5"><dt className="text-sm text-ink-muted">{label}</dt>
      <dd><span className={`mt-1 block font-serif text-3xl font-semibold lining-nums xl:text-[1.65rem] ${bad ? "text-bad" : ""}`}>{value}</span>
        {diff !== null && Math.abs(diff) >= 0.5 ? <span className={`mt-1 block text-xs font-semibold ${good ? "text-ok" : "text-bad"}`}>{diff > 0 ? "▲" : "▼"} {Math.abs(diff).toLocaleString("id-ID", { maximumFractionDigits: 0 })}% <span className="font-normal text-ink-soft">dari periode sebelumnya</span></span> : !!was && <span className="mt-1 block text-xs text-ink-soft">Sama dengan periode sebelumnya</span>}
        {note && <span className="mt-1 block text-xs text-ink-soft">{note}</span>}</dd></div>
  );
}

const short = (n: number) => { const a = Math.abs(n), [d, u] = a >= 1e9 ? [1e9, " M"] : a >= 1e6 ? [1e6, " jt"] : a >= 1e3 ? [1e3, " rb"] : [1, ""]; return `${n < 0 ? "−" : ""}${(a / d).toLocaleString("id-ID", { maximumFractionDigits: 1 })}${u}`; };
const COLORS = ["#3a6ea5", "#b9791a"];
/** Batang per bulan untuk dua angka dengan satuan yang sama. Nilai rinci muncul saat disentuh atau difokus, dan ada di tabel. */
export function MonthBars({ title, note, series, rows }: { title: string; note?: string; series: [string, string]; rows: { month: string; values: [number, number] }[] }) {
  const all = rows.flatMap((r) => r.values), top = Math.max(0, ...all), low = Math.min(0, ...all), raw = (top - low || 1) / 4, base = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find((k) => k * base >= raw)! * base;
  const max = Math.ceil(top / step) * step || step, min = Math.floor(low / step) * step, at = (v: number) => ((v - min) / (max - min)) * 100, ticks = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step);
  const name = (m: string, long = false) => new Date(m).toLocaleDateString("id-ID", { month: long ? "long" : "short", year: long ? "numeric" : undefined, timeZone: "UTC" });
  return (
    <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">{title}</h2>{note && <p className="mt-1 text-sm text-ink-muted">{note}</p>}
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">{series.map((s, i) => <li key={s} className="flex items-center gap-2"><span aria-hidden className="size-3 rounded-sm" style={{ background: COLORS[i] }} />{s}</li>)}</ul>
      {all.every((v) => !v) ? <p className="grid h-56 place-items-center text-sm text-ink-muted">Belum ada transaksi di enam bulan ini.</p> : (
        <div className="mt-6 flex gap-3">
          <div aria-hidden className="relative h-52 w-14 shrink-0 text-right text-xs text-ink-soft">{ticks.map((t) => <span key={t} className="absolute right-0 translate-y-1/2 tabular-nums" style={{ bottom: `${at(t)}%` }}>{short(t)}</span>)}</div>
          <div className="min-w-0 flex-1"><div className="relative h-52">
            {ticks.map((t) => <span key={t} aria-hidden className={`absolute inset-x-0 border-t ${Math.abs(t) < step / 2 ? "border-sand-400" : "border-sand-200"}`} style={{ bottom: `${at(t)}%` }} />)}
            <ul className="absolute inset-0 flex">{rows.map((r, n) => (
              <li key={r.month} tabIndex={0} aria-label={`${name(r.month, true)}: ${series.map((s, i) => `${s} ${rupiah(r.values[i]!)}`).join(", ")}`} className="group relative flex-1 rounded-lg hover:bg-sand-100/70">
                {r.values.map((v, i) => <span key={i} aria-hidden className={`absolute w-[min(24px,34%)] ${v < 0 ? "rounded-b" : "rounded-t"} transition-[filter] group-hover:brightness-110`} style={{ background: COLORS[i], [i ? "left" : "right"]: "calc(50% + 1px)", bottom: `${at(Math.min(v, 0))}%`, height: `${at(Math.max(v, 0)) - at(Math.min(v, 0))}%` }} />)}
                <span aria-hidden className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden w-max rounded-xl bg-ink px-3 py-2 text-xs text-white shadow-lg group-hover:block group-focus:block ${n < 2 ? "left-0" : n > rows.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2"}`}><span className="opacity-75">{name(r.month, true)}</span>{series.map((s, i) => <span key={s} className="mt-1 flex items-center gap-2"><span className="h-0.5 w-3" style={{ background: COLORS[i] }} /><strong className="tabular-nums">{rupiah(r.values[i]!)}</strong><span className="opacity-75">{s}</span></span>)}</span>
              </li>))}</ul></div>
            <ul aria-hidden className="mt-2 flex text-center text-xs text-ink-soft">{rows.map((r) => <li key={r.month} className="flex-1">{name(r.month)}</li>)}</ul></div>
        </div>
      )}
      <details className="mt-4 text-sm print:hidden"><summary className="font-semibold text-amber underline underline-offset-4">Lihat sebagai tabel</summary>
        <div className="overflow-x-auto"><table className="mt-2 w-full"><thead><tr className="text-left text-xs text-ink-muted"><th className="py-2 pr-4">Bulan</th>{series.map((s) => <th key={s} className="py-2 pl-4 text-right">{s}</th>)}</tr></thead><tbody className="divide-y divide-sand-200">{rows.map((r) => <tr key={r.month}><td className="whitespace-nowrap py-2 pr-4">{name(r.month, true)}</td>{r.values.map((v, i) => <td key={i} className="whitespace-nowrap py-2 pl-4 text-right font-mono">{rupiah(v)}</td>)}</tr>)}</tbody></table></div></details>
    </section>
  );
}

/** Batang mendatar untuk membandingkan besaran; satu warna karena yang dibaca panjangnya. */
export function Ranked({ title, rows, empty, format = rupiah }: { title: string; rows: { name: string; value: number; note?: string }[]; empty: string; format?: (n: number) => string }) {
  const top = Math.max(1, ...rows.map((r) => r.value));
  return <section className="card p-5"><h2 className="font-serif text-2xl font-semibold">{title}</h2>
    {rows.length === 0 ? <p className="mt-4 text-sm text-ink-muted">{empty}</p> : <ul className="mt-4 space-y-3.5 text-sm">{rows.map((r) => <li key={r.name}><div className="flex justify-between gap-4"><span className="min-w-0">{r.name}{r.note && <span className="ml-2 text-xs text-ink-soft">{r.note}</span>}</span><span className="shrink-0 font-semibold tabular-nums">{format(r.value)}</span></div><div className="mt-1.5 h-2 rounded-full bg-sand-100"><div className="h-2 rounded-full" style={{ width: `${Math.max(1, (r.value / top) * 100)}%`, background: COLORS[0] }} /></div></li>)}</ul>}</section>;
}

export const money = (n: number) => (Math.round(n) < 0 ? `(${rupiah(-n)})` : rupiah(n || 0));
/** Tabel laporan: `rows` rinci, lalu baris jumlah. Angka kurang dari nol ditulis dalam kurung. */
export const Sheet = ({ title, rows, total, cols = 1 }: { title?: string; rows: { name: React.ReactNode; values: number[] }[]; total?: { name: string; values: number[]; strong?: boolean }; cols?: number }) => (
  <tbody className="border-b border-sand-300">
    {title && <tr><th colSpan={cols + 1} scope="colgroup" className="pb-1 pt-5 text-left text-sm font-semibold">{title}</th></tr>}
    {rows.map((r, i) => <tr key={i}><td className="py-1.5 pr-4 text-ink-muted">{r.name}</td>{r.values.map((v, n) => <td key={n} className="whitespace-nowrap py-1.5 pl-4 text-right font-mono">{money(v)}</td>)}</tr>)}
    {total && <tr className={total.strong ? "text-base" : ""}><th scope="row" className="py-2.5 pr-4 text-left font-semibold">{total.name}</th>{total.values.map((v, n) => <td key={n} className={`whitespace-nowrap py-2.5 pl-4 text-right font-mono font-semibold ${total.strong && v < 0 ? "text-bad" : ""}`}>{money(v)}</td>)}</tr>}
  </tbody>
);
