"use client";
import { useEffect, useState } from "react";
import { api, message } from "@/lib/api";
import type { PublicSku, Segment, Technique } from "@/lib/types";

export type TierView = { tier: string; perUnit: number; total: number; ppn: number; earliest: string; packaging: { code: string; name: string }; items: { sku: PublicSku; technique: Technique; size: string }[] };
export type Allocation = { segment: Segment; featured: TierView | null; tiers: TierView[]; hint: { minBudget: number | null; earliest: string | null } | null };

/** Rekomendasi langsung saat slider digeser; permintaan lama dibatalkan. */
export function useAllocation(brief: { budget: number; qty: number; targetDate: string; segment: Segment; sku?: string | null }) {
  const [data, setData] = useState<Allocation | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const { budget, qty, targetDate, segment, sku } = brief;
  useEffect(() => {
    const stop = new AbortController();
    setLoading(true);
    const t = setTimeout(() => {
      api<Allocation>("budget/allocate", "POST", { budget, qty, targetDate, segment, sku }, stop.signal)
        .then((d) => { setData(d); setError(""); setLoading(false); }, (e) => { if (!stop.signal.aborted) { setError(message(e)); setData(null); setLoading(false); } });
    }, 220);
    return () => { clearTimeout(t); stop.abort(); };
  }, [budget, qty, targetDate, segment, sku]);
  return { data, error, loading };
}
