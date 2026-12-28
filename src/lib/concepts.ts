import { adapt, preflight } from "./preflight.ts";
import type { Design, Mood, OrderItem } from "./types.ts";

export type Concept = { name: string; rationale: string } & Pick<Design, "pattern" | "layout" | "font" | "ink" | "accent" | "productColor" | "monogram">;

export const MOOD_INFO: Record<Mood, { name: string; note: string; swatch: [string, string] }> = {
  luxury: { name: "Minimalist Luxury", note: "Obsidian & emas", swatch: ["#1A1A1D", "#D4AF37"] },
  corporate: { name: "Corporate Bold", note: "Navy & gading", swatch: ["#223042", "#EAE3D5"] },
  botanical: { name: "Rustic Botanical", note: "Hijau sage & daun", swatch: ["#5C6B5B", "#FAF9F6"] },
  nusantara: { name: "Modern Nusantara", note: "Terakota & garis batik", swatch: ["#9A4E3A", "#D4AF37"] },
  romantic: { name: "Floral Romantic", note: "Blush & burgundy", swatch: ["#F3DAD6", "#7A2E3A"] },
  arabesque: { name: "Arabesque Gold", note: "Zamrud & geometri emas", swatch: ["#17453B", "#D8B45A"] },
  celestial: { name: "Midnight Celestial", note: "Langit malam & bintang", swatch: ["#1B2440", "#E8CF8E"] },
  retro: { name: "Retro Sunburst", note: "Mustard & bata", swatch: ["#E9B44C", "#B5482F"] },
};

export const PRODUCT_COLORS = [
  { name: "Obsidian", hex: "#1A1A1D" }, { name: "Ivory", hex: "#EFECE6" }, { name: "Sage", hex: "#5C6B5B" },
  { name: "Navy", hex: "#223042" }, { name: "Terracotta", hex: "#9A4E3A" },
  { name: "Blush", hex: "#F3DAD6" }, { name: "Burgundy", hex: "#6B2733" }, { name: "Zamrud", hex: "#17453B" }, { name: "Mustard", hex: "#E9B44C" },
];

const c = (name: string, rationale: string, layout: Design["layout"], pattern: Design["pattern"], font: Design["font"], productColor: string, ink: string, accent: string, monogram: boolean): Concept =>
  ({ name, rationale, layout, pattern, font, productColor, ink, accent, monogram });

/** Pustaka konsep yang selalu lolos preflight; dipakai tanpa kunci AI atau saat agen gagal. */
export const LIBRARY: Record<Mood, [Concept, ...Concept[]]> = {
  luxury: [
    c("Monogram Senyap", "Inisial kecil dan ruang kosong yang luas; nama jadi pusat perhatian.", "center", "none", "serif", "#1A1A1D", "#D4AF37", "#D4AF37", true),
    c("Bingkai Deco", "Garis kipas art deco membingkai nama seperti kartu undangan.", "frame", "deco", "serif", "#1A1A1D", "#E3C766", "#B8912B", false),
    c("Gading dan Tinta", "Dasar terang dengan tinta gelap, aman untuk semua ukuran teks.", "center", "none", "serif", "#EFECE6", "#1A1A1D", "#B8912B", true),
    c("Pita Emas", "Motif deco hanya di sepertiga bawah agar nama tetap lega.", "band", "deco", "serif", "#1A1A1D", "#F4F1EA", "#D4AF37", false),
    c("Lengkung Emas", "Gerbang bergaris ganda dengan nama tulisan tangan.", "arch", "none", "script", "#1A1A1D", "#EBD28A", "#D4AF37", false),
    c("Medali Romawi", "Cincin emas berbintik dengan huruf kapital klasik.", "medallion", "none", "roman", "#1A1A1D", "#EBD28A", "#D4AF37", false),
    c("Guilloche Emas", "Garis jalin halus seperti ukiran kertas berharga.", "band", "guilloche", "serif", "#1A1A1D", "#F4F1EA", "#D4AF37", false),
    c("Kisi Senja", "Empat kelopak bergaris ganda membingkai nama.", "frame", "quatrefoil", "serif", "#1A1A1D", "#EBD28A", "#B8912B", false),
  ],
  corporate: [
    c("Identitas Tegas", "Huruf tanpa kait dengan kontras tinggi, mudah diselaraskan dengan logo.", "center", "none", "sans", "#223042", "#FAF9F6", "#D4AF37", false),
    c("Faset Dinamis", "Bidang segitiga di bawah memberi energi tanpa mengganggu nama.", "band", "facet", "sans", "#EFECE6", "#223042", "#2F6DB5", false),
    c("Plakat Resmi", "Nama di atas panel terang, cocok untuk penghargaan dan acara.", "plaque", "facet", "sans", "#223042", "#1A1A1D", "#EAE3D5", false),
    c("Garis Bersih", "Bingkai tipis untuk tampilan formal.", "frame", "deco", "sans", "#223042", "#FAF9F6", "#8FA3B8", false),
    c("Terrazzo Kantor", "Serpihan batu halus di bawah, segar tetapi tetap rapi.", "band", "terrazzo", "sans", "#EFECE6", "#223042", "#D08A3C", false),
    c("Segel Resmi", "Medali bergaris untuk hadiah direksi dan penghargaan.", "medallion", "none", "roman", "#223042", "#FAF9F6", "#C9B27A", false),
    c("Sarang Presisi", "Segi enam bersih untuk brand teknologi dan industri.", "band", "hexagon", "sans", "#EFECE6", "#223042", "#3C6E9F", false),
    c("Tulang Ikan", "Tekstur kain jas yang tenang di sekeliling nama.", "frame", "herringbone", "sans", "#223042", "#FAF9F6", "#7F93A8", false),
  ],
  botanical: [
    c("Ranting Pagi", "Ranting daun tumbuh dari bawah, nama melayang di atasnya.", "band", "botanical", "serif", "#EFECE6", "#3C4A3B", "#5C6B5B", false),
    c("Lingkar Daun", "Daun membingkai nama seperti karangan bunga.", "frame", "botanical", "serif", "#5C6B5B", "#FAF9F6", "#C9D3BE", false),
    c("Kebun Senyap", "Tanpa motif; warna sage yang bercerita.", "center", "none", "serif", "#5C6B5B", "#FAF9F6", "#EAE3D5", true),
    c("Label Herbarium", "Panel gading di atas motif daun, seperti label koleksi.", "plaque", "botanical", "serif", "#5C6B5B", "#2F3A2E", "#F4F1EA", false),
    c("Gerbang Taman", "Lengkung di antara daun, nama tulisan tangan di tengah.", "arch", "botanical", "script", "#EFECE6", "#34432F", "#6E8263", false),
    c("Bunga Liar", "Hamparan bunga mekar di bawah nama.", "band", "floral", "serif", "#EFECE6", "#3C4A3B", "#A9B48F", false),
    c("Bayang Palem", "Pelepah palem dua nada di bawah nama.", "band", "palm", "serif", "#EFECE6", "#34432F", "#7F9674", false),
    c("Anyam Rotan", "Anyaman rotan hangat sebagai bingkai.", "frame", "rattan", "serif", "#EFECE6", "#4A3B28", "#B08D57", false),
  ],
  nusantara: [
    c("Kawung Tepi", "Motif kawung modern sebagai pita bawah.", "band", "kawung", "serif", "#9A4E3A", "#FAF3E3", "#E0B64A", false),
    c("Bingkai Kawung", "Kawung mengelilingi nama, terinspirasi tepi kain batik.", "frame", "kawung", "serif", "#EFECE6", "#5A2A1D", "#9A4E3A", false),
    c("Terakota Polos", "Inisial dan nama di atas warna tanah.", "center", "none", "serif", "#9A4E3A", "#FAF3E3", "#E0B64A", true),
    c("Cap Pusaka", "Panel gading di atas kawung penuh.", "plaque", "kawung", "serif", "#9A4E3A", "#5A2A1D", "#F4E9D0", false),
    c("Megamendung", "Awan bertingkat khas Cirebon mengalir di bawah nama.", "band", "mendung", "serif", "#223042", "#F4F1EA", "#3F78B5", false),
    c("Medali Mendung", "Awan megamendung mengelilingi medali nama.", "medallion", "mendung", "roman", "#9A4E3A", "#FAF3E3", "#E0B64A", false),
    c("Parang Modern", "Batik parang diagonal, lambang tekad yang tidak putus.", "band", "parang", "serif", "#223042", "#FAF3E3", "#D8B45A", false),
    c("Tenun Songket", "Belah ketupat songket keemasan mengelilingi nama.", "frame", "songket", "serif", "#6B2733", "#FBEDE8", "#D8B45A", false),
  ],
  romantic: [
    c("Kebun Peony", "Peony mekar di bawah nama tulisan tangan.", "band", "floral", "script", "#F3DAD6", "#7A2E3A", "#C9727B", false),
    c("Gerbang Mawar", "Lengkung di tengah rangkaian bunga, seperti pelaminan.", "arch", "floral", "script", "#6B2733", "#FBEDE8", "#E3A6A1", false),
    c("Medali Bunga", "Bunga mengelilingi nama dalam medali.", "medallion", "floral", "serif", "#F3DAD6", "#6B2733", "#C9727B", false),
    c("Surat Cinta", "Hanya nama dan tanggal, lembut dan lapang.", "center", "none", "script", "#6B2733", "#F8DDD6", "#E3A6A1", false),
    c("Truntum Kasih", "Batik truntum, lambang cinta yang bersemi kembali.", "frame", "truntum", "script", "#F3DAD6", "#6B2733", "#B85C68", false),
  ],
  arabesque: [
    c("Gerbang Zamrud", "Lengkung di antara bintang delapan, untuk akad dan hajatan.", "arch", "arabesque", "script", "#17453B", "#F1DFA9", "#C9A24B", false),
    c("Pita Geometri", "Anyaman geometri emas di sepertiga bawah.", "band", "arabesque", "roman", "#17453B", "#F1DFA9", "#D8B45A", false),
    c("Bingkai Gading", "Pola bintang mengelilingi nama di atas dasar terang.", "frame", "arabesque", "serif", "#EFECE6", "#17453B", "#B08A35", false),
    c("Medali Bintang", "Medali emas di atas pola penuh.", "medallion", "arabesque", "roman", "#17453B", "#F7EBC8", "#C9A24B", false),
    c("Kisi Andalusia", "Empat kelopak emas mengelilingi medali nama.", "medallion", "quatrefoil", "roman", "#17453B", "#F7EBC8", "#D8B45A", false),
  ],
  celestial: [
    c("Langit Malam", "Bulan sabit dan bintang mengelilingi medali nama.", "medallion", "celestial", "script", "#1B2440", "#F6E7BD", "#E8CF8E", false),
    c("Rasi Bintang", "Taburan bintang di bawah nama.", "band", "celestial", "serif", "#1B2440", "#F6E7BD", "#E8CF8E", false),
    c("Gerbang Bulan", "Lengkung tenang di tengah langit.", "arch", "celestial", "roman", "#1B2440", "#F6E7BD", "#D9BE78", false),
    c("Fajar Gading", "Bintang keemasan di atas dasar terang.", "frame", "celestial", "serif", "#EFECE6", "#1B2440", "#B8912B", false),
    c("Truntum Malam", "Bintang kecil batik truntum di langit malam.", "band", "truntum", "serif", "#1B2440", "#F6E7BD", "#E8CF8E", false),
  ],
  retro: [
    c("Matahari Terbit", "Sinar matahari memancar dari bawah nama.", "band", "sunburst", "sans", "#EFECE6", "#6E2A1B", "#D9822B", false),
    c("Label Kopi", "Medali di atas sinar, seperti label kopi lawas.", "medallion", "sunburst", "roman", "#EFECE6", "#5A2417", "#C8643B", false),
    c("Terrazzo Ceria", "Serpihan warna mengelilingi nama.", "frame", "terrazzo", "sans", "#EFECE6", "#6E2A1B", "#D9822B", false),
    c("Papan Mustard", "Panel terang di atas sinar mustard.", "plaque", "sunburst", "sans", "#B5482F", "#5A2417", "#F6E3B4", false),
    c("Gelombang Senja", "Garis bergelombang ala sampul piringan hitam.", "band", "wave", "sans", "#EFECE6", "#6E2A1B", "#C8643B", false),
  ],
};

/** Benda bulat dan segi enam: bidang persegi di tengahnya canggung, jadi bingkai dan panel diganti medali. */
const ROUND = ["slice", "mirror", "woodtag", "pin"];
export const suited = (layout: Design["layout"], model: string): Design["layout"] => (ROUND.includes(model) && layout !== "center" && layout !== "band" ? "medallion" : layout);

export type Proposal = { name: string; rationale: string; design: Design; score: number };

/** Menyesuaikan konsep dengan area cetak dan teknik satu produk, lengkap dengan skor preflight. */
export const proposals = ({ design, sku, technique }: OrderItem, concepts: Concept[]) => concepts.map(({ name, rationale, ...c }): Proposal => {
  const d = adapt({ ...design, ...c, layout: suited(c.layout, sku.model), monogram: (c.monogram || !!design.initialsOnly) && !design.logo }, sku.print_area_spec, technique, sku.surface);
  return { name, rationale, design: d, score: preflight(d, sku.print_area_spec, technique, sku.surface).score };
});
