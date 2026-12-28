import { drawArtwork, loadFonts } from "./artwork.ts";
import { LIBRARY } from "./concepts.ts";
import { PACKAGES } from "./packages.ts";
import { adapt } from "./preflight.ts";
import type { Design, Mood, PublicSku, Segment, Technique } from "./types.ts";
import type { ScenePart } from "./viewer.ts";

const LOOK: Record<Segment, { mood: Mood; pick: number }> = { WEDDING: { mood: "botanical", pick: 0 }, CORPORATE: { mood: "corporate", pick: 1 }, UMKM: { mood: "nusantara", pick: 0 } };
export const heroDesign = (segment: Segment, text: { main: string; sub: string }): Design => {
  const { mood, pick } = LOOK[segment], { name: _n, rationale: _r, ...concept } = LIBRARY[mood][pick]!;
  return { ...concept, main: text.main, sub: text.sub, mood, qr: "", logo: null };
};

type Item = { sku: Pick<PublicSku, "code" | "model" | "model_file" | "print_area_spec" | "surface">; technique: Technique };
/** Kotak dan isinya untuk viewer. Hanya produk yang ada di `items` yang ikut, jadi panggung selalu sama dengan paket yang dihitung server. */
export async function packParts(segment: Segment, items: Item[], text: { main: string; sub: string }): Promise<ScenePart[]> {
  const pack = PACKAGES[segment], base = heroDesign(segment, text);
  await loadFonts();
  return [{ id: pack.box, color: pack.boxColor }, ...pack.slots.flatMap((slot) => {
    const item = items.find((i) => i.sku.code === slot.sku);
    if (!item) return [];
    const { sku, technique } = item, area = sku.print_area_spec, canvas = document.createElement("canvas");
    // Barang kecil di dalam paket: motif dilepas dan warnanya mengikuti kotak, supaya satu set terlihat serasi.
    const design = adapt({ ...base, productColor: slot.color, ...slot.design }, area, technique, sku.surface);
    drawArtwork(canvas, design, area, { pxPerMm: 1024 / Math.max(area.width_mm, area.height_mm), technique, surface: sku.surface, logo: null });
    return [{ id: sku.model, file: sku.model_file, color: slot.color, art: { canvas, technique }, at: slot.at, turn: slot.turn, size: slot.size }];
  })];
}
