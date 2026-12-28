import { PACKAGES } from "./packages.ts";
import { NO_TAX, ppnOf, type Vat } from "./tax.ts";
import type { Packaging, Segment, Sku, Technique } from "./types.ts";

export const MIN_MARGIN = 30;
const PACKAGING_MARGIN = 30;
const SHIPPING_DAYS = 2;

export type Line = { sku: Sku; technique: Technique; size: string };

/** Potongan margin untuk volume; tidak pernah menembus MIN_MARGIN. */
export const volumeCut = (qty: number) => (qty >= 500 ? 10 : qty >= 300 ? 7 : qty >= 100 ? 4 : 0);

export const unitsToProduce = (sku: Sku, qty: number) => Math.ceil(qty * (1 + sku.reject_buffer_pct / 100));

/** Stok yang tidak dilacak selalu cukup. */
export const inStock = (sku: Sku, qty: number) => sku.stock == null || unitsToProduce(sku, qty) <= sku.stock;

/** Harga publish berlaku untuk pilihan bawaan pada jumlah minimal; dari situ didapat margin untuk teknik, ukuran, dan jumlah lain. */
export function marginOf(sku: Sku) {
  if (!sku.publish_price) return sku.margin_pct;
  const t = sku.techniques[0]!, cost = (unitsToProduce(sku, sku.moq) * (sku.base_hpp + t.hpp + sku.sizes[0]!.hpp) + t.setup_fee) / sku.moq;
  return (1 - cost / sku.publish_price) * 100 + volumeCut(sku.moq);
}

function lineQuote({ sku, technique, size }: Line, qty: number) {
  const t = sku.techniques.find((x) => x.code === technique);
  const s = sku.sizes.find((x) => x.label === size);
  if (!t || !s) throw new Error(`Kombinasi tidak tersedia untuk ${sku.name}`);
  const cost = unitsToProduce(sku, qty) * (sku.base_hpp + t.hpp + s.hpp) + t.setup_fee;
  return { cost, price: cost / (1 - Math.max(MIN_MARGIN, marginOf(sku) - volumeCut(qty)) / 100) };
}
function sum(parts: { cost: number; price: number }[], packaging: Packaging, qty: number, tax: Vat) {
  let cost = packaging.hpp * qty;
  let price = cost / (1 - PACKAGING_MARGIN / 100);
  for (const p of parts) { cost += p.cost; price += p.price; }
  const net = Math.ceil(price / qty / 100 - 1e-6) * 100 * qty, ppn = ppnOf(net, tax), total = net + ppn;
  return { perUnit: total / qty, total, ppn, cost: Math.round(cost), marginPct: (1 - cost / net) * 100 };
}
/** `total` dan `perUnit` adalah harga akhir termasuk PPN; margin dihitung dari harga sebelum PPN. */
export const quote = (lines: Line[], packaging: Packaging, qty: number, tax: Vat = NO_TAX) => sum(lines.map((l) => lineQuote(l, qty)), packaging, qty, tax);

export type Capacity = Record<string, { daily: number; backlog: number }>;

export const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
export const addDays = (iso: string, days: number) => new Date(Date.parse(iso + "T00:00:00Z") + days * 864e5).toISOString().slice(0, 10);

function daysNeeded(lines: Line[], qty: number, capacity: Capacity) {
  let machine = 0, lead = 0;
  for (const { sku, technique } of lines) {
    let units = capacity[technique]!.backlog;
    for (const l of lines) if (l.technique === technique) units += unitsToProduce(l.sku, qty);
    machine = Math.max(machine, Math.ceil(units / capacity[technique]!.daily));
    lead = Math.max(lead, sku.lead_time_days);
  }
  return lead + machine + SHIPPING_DAYS;
}
/** Tanggal tiba paling cepat, dengan antrean mesin yang sudah dibayar diperhitungkan. */
export const earliestDate = (lines: Line[], qty: number, capacity: Capacity, from = today()) => addDays(from, daysNeeded(lines, qty, capacity));

const TIERS = [
  { tier: "Hemat", cap: 0.6 },
  { tier: "Balanced", cap: 0.82 },
  { tier: "Signature", cap: 1 },
] as const;
/** Paket kurasi dari packages.ts; yang lain dirakit dari budget. */
export const FEATURED = "Paket pilihan";
export type TierName = (typeof TIERS)[number]["tier"] | typeof FEATURED;
export type Tier = { tier: TierName; lines: Line[]; packaging: Packaging; perUnit: number; total: number; ppn: number; earliest: string };

/** `sku`: kode produk yang wajib ada di setiap paket, misalnya dari halaman katalog. */
export type Brief = { budget: number; qty: number; targetDate: string; segment: Segment; sku?: string | null };

export function allocate(brief: Brief, skus: Sku[], packagings: Packaging[], capacity: Capacity, from = today(), tax: Vat = NO_TAX) {
  const { budget, qty, targetDate, segment } = brief;
  const pool = skus.filter((s) => s.is_active && s.moq <= qty && inStock(s, qty) && (s.segments[segment] > 0 || s.code === brief.sku))
    .map((sku): Line => ({ sku, technique: sku.techniques[0]!.code, size: sku.sizes[0]!.label }));

  const combos: Line[][] = pool.flatMap((a, i) => [
    [a],
    ...pool.slice(i + 1).flatMap((b, j) => [[a, b], ...pool.slice(i + j + 2).map((c) => [a, b, c])]),
  ]).filter((c) => !brief.sku || c.some((l) => l.sku.code === brief.sku));

  // Puluhan ribu kombinasi per permintaan: harga tiap produk dan tanggal tiap lama pengerjaan cukup dihitung sekali.
  const priced = new Map(pool.map((l) => [l, lineQuote(l, qty)])), dates = new Map<number, string>();
  let cheapest = Infinity;
  let soonest = "9999-12-31";
  const options = combos.flatMap((lines) => {
    const days = daysNeeded(lines, qty, capacity), parts = lines.map((l) => priced.get(l)!);
    let earliest = dates.get(days);
    if (!earliest) dates.set(days, (earliest = addDays(from, days)));
    const inTime = earliest <= targetDate;
    return packagings.flatMap((packaging) => {
      const { perUnit, total, ppn } = sum(parts, packaging, qty, tax);
      if (inTime) cheapest = Math.min(cheapest, total);
      if (total <= budget && earliest < soonest) soonest = earliest;
      if (!inTime || total > budget) return [];
      const fit = lines.reduce((n, l) => n + l.sku.segments[segment], 0) / lines.length;
      return [{ lines, packaging, perUnit, total, ppn, earliest, fit }];
    });
  });

  const tiers: Tier[] = [];
  const used = new Set<string>();
  for (const { tier, cap } of TIERS) {
    // Barang yang cocok lebih penting daripada menghabiskan budget; jenis barang utama tidak diulang antar paket.
    const score = (o: (typeof options)[number]) => o.fit * 0.5 + o.total / (budget * cap);
    let best: (typeof options)[number] | undefined, top = -Infinity;
    for (const o of options) {
      if (o.total > budget * cap || score(o) <= top || o.lines.some((l) => l.sku.code !== brief.sku && used.has(l.sku.code)) || tiers.some((t) => t.total === o.total)) continue;
      best = o; top = score(o);
    }
    if (!best) continue;
    best.lines.forEach((l) => used.add(l.sku.code));
    const { fit: _, ...rest } = best;
    tiers.push({ tier, ...rest });
  }
  // Barang yang tidak dijual, kurang stok, atau di bawah minimal pesan tidak ikut; budget dan tanggal tidak menyaringnya, supaya pelanggan melihat harga sebenarnya.
  const pack = PACKAGES[segment], packLines = pack.slots.flatMap((s) => pool.find((l) => l.sku.code === s.sku) ?? []), box = packagings.find((p) => p.code === pack.packaging);
  const { perUnit, total, ppn } = packLines.length > 1 && box ? quote(packLines, box, qty, tax) : { perUnit: 0, total: 0, ppn: 0 };
  const featured: Tier | null = total && box ? { tier: FEATURED, lines: packLines, packaging: box, perUnit, total, ppn, earliest: earliestDate(packLines, qty, capacity, from) } : null;
  return {
    tiers, featured,
    // Hanya diisi saat tidak ada paket, supaya UI bisa menyarankan perbaikan yang konkret.
    hint: tiers.length ? null : { minBudget: Number.isFinite(cheapest) ? cheapest : null, earliest: soonest.startsWith("9999") ? null : soonest },
  };
}
