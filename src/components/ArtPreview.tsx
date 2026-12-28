"use client";
import { useEffect, useRef } from "react";
import { drawArtwork, loadFonts, loadLogo } from "@/lib/artwork";
import type { Design, PublicSku, Technique } from "@/lib/types";

/** Artwork datar di atas warna bahan. Teknik satu nada diberi warna hasil jadinya agar tetap terbaca. */
export function ArtPreview({ sku, design, technique, guides, className = "" }: { sku: PublicSku; design: Design; technique: Technique; guides?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const area = sku.print_area_spec;
  const base = sku.surface ?? design.productColor;
  useEffect(() => {
    let stale = false;
    Promise.all([loadLogo(design).catch(() => null), loadFonts()]).then(([logo]) => {
      if (stale || !ref.current) return;
      const dark = parseInt(base.slice(1, 3), 16) < 128;
      const tone = technique === "LASER_ENGRAVE" ? (sku.surface ? "#2a160b" : dark ? "#d3d6d8" : "#8d9296") : dark ? "#ffffff55" : "#00000038";
      drawArtwork(ref.current, design, area, { pxPerMm: 700 / Math.max(area.width_mm, area.height_mm), technique, surface: sku.surface, logo, tone });
    });
    return () => { stale = true; };
  }, [design, technique, sku, area, base]);
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: base, aspectRatio: `${area.width_mm} / ${area.height_mm}` }}>
      <canvas ref={ref} role="img" aria-label={`Artwork ${design.main} ${design.sub}`} className="block size-full" />
      {guides && <div className="absolute border border-dashed border-white mix-blend-difference" style={{ inset: `${(Math.max(2, Math.min(area.width_mm, area.height_mm) * 0.06) / area.height_mm) * 100}% ${(Math.max(2, Math.min(area.width_mm, area.height_mm) * 0.06) / area.width_mm) * 100}%` }} />}
    </div>
  );
}
