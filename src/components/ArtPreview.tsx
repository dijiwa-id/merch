"use client";
import { useEffect, useRef } from "react";
import { drawArtwork, drawCrest, loadFonts, loadLogo, pattern as drawPattern } from "@/lib/artwork";
import { contrast } from "@/lib/preflight";
import { initialsOf, type Design, type PublicSku, type Technique } from "@/lib/types";

/** Artwork datar di atas warna bahan. Teknik satu nada diberi warna hasil jadinya agar tetap terbaca. */
export function ArtPreview({ sku, design, technique, guides, className = "" }: { sku: PublicSku; design: Design; technique: Technique; guides?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const area = sku.print_area_spec;
  const base = sku.surface ?? design.productColor;
  useEffect(() => {
    let stale = false;
    Promise.all([loadLogo(design).catch(() => null), loadFonts(design)]).then(([logo]) => {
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

/** Satu bentuk monogram dengan huruf dan inisial desain sekarang. */
export function CrestSwatch({ kind, design }: { kind: NonNullable<Design["crest"]>; design: Design }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const letters = initialsOf(design) || "AB", { font } = design;
  useEffect(() => {
    let stale = false;
    loadFonts({ font }).then(() => {
      if (stale || !ref.current) return;
      const c = ref.current.getContext("2d")!;
      c.clearRect(0, 0, 160, 160);
      c.drawImage(drawCrest(160, 4, letters, kind, font, "#181816"), 0, 0);
    });
    return () => { stale = true; };
  }, [kind, letters, font]);
  return <canvas ref={ref} width={160} height={160} aria-hidden className="mx-auto block size-16" />;
}

/** Contoh motif dalam warna desain sekarang. Aksen yang menyatu dengan bahan diganti supaya motif tetap terlihat. */
export function PatternSwatch({ pattern, accent, base }: { pattern: Design["pattern"]; accent: string; base: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const tint = contrast(accent, base) >= 1.5 ? accent : contrast("#FAF9F6", base) > contrast("#1A1A1D", base) ? "#FAF9F6" : "#1A1A1D";
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.clearRect(0, 0, 240, 160);
    drawPattern(c, { pattern, ink: "#1A1A1D", layout: "frame" }, { x: 0, y: 0, w: 240, h: 160 }, 46, tint, false);
  }, [pattern, tint]);
  return <canvas ref={ref} width={240} height={160} aria-hidden className="block w-full rounded-lg" style={{ background: base }} />;
}
