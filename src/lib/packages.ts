import type { Design, Segment } from "./types.ts";

/** Tempat satu produk di dalam kotak: posisi alas dan kemiringan (cm dan radian; y ke atas, z ke depan). `size`: sisi terpanjang, untuk model unggahan. */
type Slot = { sku: string; at: [number, number, number]; turn: [number, number, number]; size: number; color: string; design?: Partial<Design> };
/** Paket pilihan per segmen: tampil di hero dan ditawarkan pertama di pemesanan. Harga, stok, dan nama selalu dari katalog; di sini hanya isi dan tata letaknya. */
export const PACKAGES: Record<Segment, { name: string; packaging: string; box: string; boxColor: string; slots: Slot[] }> = {
  WEDDING: { name: "Paket pernikahan", packaging: "RIGID", box: "pack_wedding", boxColor: "#F3EDE2", slots: [
    { sku: "serut", at: [4.4, 1.8, -3.4], turn: [-0.2, -0.06, -0.05], size: 21.9, color: "#EFE7D8", design: { layout: "band", pattern: "botanical" } },
    { sku: "candle", at: [-5.2, 4.6, 2.2], turn: [-0.05, -0.3, 0], size: 12.8, color: "#F1ECE3" },
    { sku: "coaster", at: [11, 0, 13.4], turn: [-0.02, -0.18, 0], size: 14.5, color: "#7A5238" }] },
  CORPORATE: { name: "Paket korporat", packaging: "RIGID", box: "pack_corporate", boxColor: "#22314A", slots: [
    { sku: "notebook", at: [5.2, 0.8, -4.4], turn: [-0.18, -0.05, -0.05], size: 24, color: "#A5633C", design: { layout: "band", ink: "#F0D9A4" } },
    { sku: "tumbler", at: [-7.4, 2.2, -1], turn: [-0.14, -0.3, 0.06], size: 21.6, color: "#EFE9DD", design: { ink: "#223042" } },
    { sku: "wallet", at: [4.8, 4.8, 4.4], turn: [-0.42, -0.12, 0.05], size: 10.4, color: "#C08A5C" }] },
  UMKM: { name: "Paket UMKM", packaging: "KRAFT", box: "pack_umkm", boxColor: "#D6B68C", slots: [
    { sku: "coffeebag", at: [-5.6, 2.4, -2.8], turn: [-0.16, 0.08, 0.04], size: 20.7, color: "#C9A47A", design: { layout: "plaque", pattern: "kawung", accent: "#F4E9D0" } },
    { sku: "cup", at: [5.6, 2.8, 0.4], turn: [-0.08, -0.34, -0.05], size: 13.8, color: "#F1ECE3" },
    { sku: "soap", at: [7.4, 0, 13.8], turn: [0, -0.24, 0], size: 9.5, color: "#E9DDC6" }] },
};
