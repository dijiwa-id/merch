import type { Packaging, Segment, Sku, Technique } from "./types.ts";

export const MIN_MARGIN = 30;
const PACKAGING_MARGIN = 30;
const SHIPPING_DAYS = 2;

export type Line = { sku: Sku; technique: Technique; size: string };

/** Potongan margin untuk volume; tidak pernah menembus MIN_MARGIN. */
const volumeCut = (qty: number) => (qty >= 500 ? 10 : qty >= 300 ? 7 : qty >= 100 ? 4 : 0);

export const unitsToProduce = (sku: Sku, qty: number) => Math.ceil(qty * (1 + sku.reject_buffer_pct / 100));

export function quote(lines: Line[], packaging: Packaging, qty: number) {
  let cost = packaging.hpp * qty;
  let price = cost / (1 - PACKAGING_MARGIN / 100);
  for (const { sku, technique, size } of lines) {
    const t = sku.techniques.find((x) => x.code === technique);
    const s = sku.sizes.find((x) => x.label === size);
    if (!t || !s) throw new Error(`Kombinasi tidak tersedia untuk ${sku.name}`);
    const lineCost = unitsToProduce(sku, qty) * (sku.base_hpp + t.hpp + s.hpp) + t.setup_fee;
    cost += lineCost;
    price += lineCost / (1 - Math.max(MIN_MARGIN, sku.margin_pct - volumeCut(qty)) / 100);
  }
  const perUnit = Math.ceil(price / qty / 100) * 100;
  const total = perUnit * qty;
  return { perUnit, total, cost: Math.round(cost), marginPct: (1 - cost / total) * 100 };
}

export type Capacity = Record<string, { daily: number; backlog: number }>;

export const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
export const addDays = (iso: string, days: number) => new Date(Date.parse(iso + "T00:00:00Z") + days * 864e5).toISOString().slice(0, 10);

/** Tanggal tiba paling cepat, dengan antrean mesin yang sudah dibayar diperhitungkan. */
export function earliestDate(lines: Line[], qty: number, capacity: Capacity, from = today()) {
  const load: Record<string, number> = {};
  for (const l of lines) load[l.technique] = (load[l.technique] ?? 0) + unitsToProduce(l.sku, qty);
  const machineDays = Math.max(...Object.entries(load).map(([t, units]) => Math.ceil((units + capacity[t]!.backlog) / capacity[t]!.daily)));
  return addDays(from, Math.max(...lines.map((l) => l.sku.lead_time_days)) + machineDays + SHIPPING_DAYS);
}

const TIERS = [
  { tier: "Hemat", cap: 0.6 },
  { tier: "Balanced", cap: 0.82 },
  { tier: "Signature", cap: 1 },
] as const;
export type TierName = (typeof TIERS)[number]["tier"];
export type Tier = { tier: TierName; lines: Line[]; packaging: Packaging; perUnit: number; total: number; earliest: string };

/** `sku`: kode produk yang wajib ada di setiap paket, misalnya dari halaman katalog. */
export type Brief = { budget: number; qty: number; targetDate: string; segment: Segment; sku?: string | null };

export function allocate(brief: Brief, skus: Sku[], packagings: Packaging[], capacity: Capacity, from = today()) {
  const { budget, qty, targetDate, segment } = brief;
  const pool = skus.filter((s) => s.is_active && s.moq <= qty && (s.segments[segment] > 0 || s.code === brief.sku))
    .map((sku): Line => ({ sku, technique: sku.techniques[0]!.code, size: sku.sizes[0]!.label }));

  const combos: Line[][] = pool.flatMap((a, i) => [
    [a],
    ...pool.slice(i + 1).flatMap((b, j) => [[a, b], ...pool.slice(i + j + 2).map((c) => [a, b, c])]),
  ]).filter((c) => !brief.sku || c.some((l) => l.sku.code === brief.sku));

  let cheapest = Infinity;
  let soonest = "9999-12-31";
  const options = combos.flatMap((lines) => {
    const earliest = earliestDate(lines, qty, capacity, from);
    const inTime = earliest <= targetDate;
    return packagings.flatMap((packaging) => {
      const { perUnit, total } = quote(lines, packaging, qty);
      if (inTime) cheapest = Math.min(cheapest, total);
      if (total <= budget && earliest < soonest) soonest = earliest;
      if (!inTime || total > budget) return [];
      const fit = lines.reduce((n, l) => n + l.sku.segments[segment], 0) / lines.length;
      return [{ lines, packaging, perUnit, total, earliest, fit }];
    });
  });

  const tiers: Tier[] = [];
  const used = new Set<string>();
  for (const { tier, cap } of TIERS) {
    // Barang yang cocok lebih penting daripada menghabiskan budget; jenis barang utama tidak diulang antar paket.
    const score = (o: (typeof options)[number]) => o.fit * 0.5 + o.total / (budget * cap);
    const best = options.filter((o) => o.total <= budget * cap && !o.lines.some((l) => l.sku.code !== brief.sku && used.has(l.sku.code)) && !tiers.some((t) => t.total === o.total))
      .sort((a, b) => score(b) - score(a))[0];
    if (!best) continue;
    best.lines.forEach((l) => used.add(l.sku.code));
    const { fit: _, ...rest } = best;
    tiers.push({ tier, ...rest });
  }
  return {
    tiers,
    // Hanya diisi saat tidak ada paket, supaya UI bisa menyarankan perbaikan yang konkret.
    hint: tiers.length ? null : { minBudget: Number.isFinite(cheapest) ? cheapest : null, earliest: soonest.startsWith("9999") ? null : soonest },
  };
}
