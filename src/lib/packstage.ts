import { BRAND, drawArtwork, loadLogo } from "./artwork.ts";
import { PACKAGES } from "./packages.ts";
import { adapt, layout } from "./preflight.ts";
import type { Design, PrintArea, PublicSku, Segment, Technique } from "./types.ts";
import type { ScenePart } from "./viewer.ts";

const LOOK: Record<Segment, Pick<Design, "mood" | "productColor" | "ink" | "accent">> = {
  WEDDING: { mood: "botanical", productColor: "#F1ECE3", ink: "#4A5A45", accent: "#5C6B5B" },
  CORPORATE: { mood: "corporate", productColor: "#223042", ink: "#E3CFA0", accent: "#C9B27A" },
  UMKM: { mood: "nusantara", productColor: "#E9DDC6", ink: "#4A3024", accent: "#9A4E3A" },
};
/** Desain contoh di halaman depan: logo dijiwa sendiri, supaya tidak ada nama brand rekaan. */
export const heroDesign = (segment: Segment, area: PrintArea, technique: Technique, surface: string | null, over: Partial<Design> = {}): Design => {
  const d = adapt({ ...LOOK[segment], pattern: "none", layout: "center", font: "serif", monogram: false, main: "", sub: "", qr: "", logo: BRAND.stack, ...over }, area, technique, surface), { mark } = layout(d, area);
  return mark && mark.w / mark.h > 2.4 ? { ...d, logo: BRAND.wide } : d;
};

type Item = { sku: Pick<PublicSku, "code" | "model" | "model_file" | "print_area_spec" | "surface">; technique: Technique };
/** Kotak dan isinya untuk viewer. Hanya produk yang ada di `items` yang ikut, jadi panggung selalu sama dengan paket yang dihitung server. */
export async function packParts(segment: Segment, items: Item[]): Promise<ScenePart[]> {
  const pack = PACKAGES[segment], logos = new Map(await Promise.all(Object.values(BRAND).map(async (b) => [b.id, await loadLogo({ logo: b })] as const)));
  return [{ id: pack.box, color: pack.boxColor }, ...pack.slots.flatMap((slot) => {
    const item = items.find((i) => i.sku.code === slot.sku);
    if (!item) return [];
    const { sku, technique } = item, area = sku.print_area_spec, canvas = document.createElement("canvas");
    // Barang kecil di dalam paket: motif dilepas dan warnanya mengikuti kotak, supaya satu set terlihat serasi.
    const design = heroDesign(segment, area, technique, sku.surface, { productColor: slot.color, ...slot.design });
    drawArtwork(canvas, design, area, { pxPerMm: 1024 / Math.max(area.width_mm, area.height_mm), technique, surface: sku.surface, logo: logos.get(design.logo!.id)! });
    return [{ id: sku.model, file: sku.model_file, color: slot.color, art: { canvas, technique }, at: slot.at, turn: slot.turn, size: slot.size }];
  })];
}
