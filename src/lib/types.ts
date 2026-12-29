import type { Vat } from "./tax.ts";
export const SEGMENTS = ["WEDDING", "CORPORATE", "UMKM"] as const;
export type Segment = (typeof SEGMENTS)[number];

export type Profile = { name: string; phone: string; email: string; company: string; address: string };

export const TECHNIQUES = ["UV_PRINT", "DTF", "LASER_ENGRAVE", "EMBOSS", "EMBROIDERY", "3D_PRINT"] as const;
export type Technique = (typeof TECHNIQUES)[number];
export const TECHNIQUE_LABEL: Record<Technique, string> = {
  UV_PRINT: "Cetak UV", DTF: "DTF", LASER_ENGRAVE: "Grafir laser", EMBOSS: "Emboss", EMBROIDERY: "Bordir", "3D_PRINT": "3D print",
};

export type PrintArea = { width_mm: number; height_mm: number; bleed_mm: number; min_dpi: number; /** Lebar yang terlihat dari depan pada benda melingkar; teks tidak keluar dari sini. */ focus_mm?: number };

export type Sku = {
  id: string; code: string; name: string; category: string; description: string;
  techniques: { code: Technique; hpp: number; setup_fee: number }[];
  sizes: { label: string; hpp: number }[];
  segments: Record<Segment, number>;
  surface: string | null; tintable: boolean;
  moq: number; /** Harga dasar dari vendor atau biaya sendiri. */ base_hpp: number; margin_pct: number; /** 0 = dihitung dari margin. */ publish_price: number; vendor: string; /** Rata-rata harga beli stok yang ada. */ avg_cost: number | null; reject_buffer_pct: number;
  print_area_spec: PrintArea; lead_time_days: number; is_active: boolean; deleted_at?: Date | null;
  /** Kode berkas model 3D. */ model: string; /** Alamat GLB unggahan; null = model bawaan. */ model_file: string | null; image: string | null;
  /** null = tidak dilacak. */ stock: number | null; min_stock: number;
};
/** SKU tanpa angka biaya: satu-satunya bentuk yang boleh sampai ke browser pelanggan. */
export type PublicSku = Omit<Sku, "base_hpp" | "margin_pct" | "publish_price" | "vendor" | "avg_cost" | "reject_buffer_pct" | "stock" | "min_stock" | "deleted_at" | "techniques" | "sizes"> & {
  techniques: Technique[]; sizes: string[]; soldOut: boolean;
};
/** Versi dari isi berkas (next.config.ts): browser menyimpannya setahun, dan perbaikan tetap langsung terlihat karena alamatnya berubah. */
export const asset = (path: string) => (process.env.ASSET_VERSION ? `${path}?v=${process.env.ASSET_VERSION}` : path);
export const thumbOf = (s: Pick<Sku, "model" | "image">) => s.image ?? asset(`/thumbs/${s.model}.webp`);
export const modelOf = (s: Pick<Sku, "model" | "model_file">) => s.model_file ?? asset(`/models/${s.model}.glb`);
export type Packaging = { code: string; name: string; hpp: number };

const FLOW = ["DRAFT", "DESIGNING", "PROOF_LOCKED", "DP_PAID", "PREFLIGHT", "PRODUCTION", "QC_APPROVED", "FINAL_PAID", "DISPATCHED", "DONE"] as const;
/** CANCELLED bukan tahap: tidak ada di STATUSES, jadi urutannya (indexOf) -1. */
export type Status = (typeof FLOW)[number] | "CANCELLED";
export const STATUSES: readonly Status[] = FLOW;
export const STATUS_LABEL: Record<Status, string> = {
  DRAFT: "Draft", DESIGNING: "Tahap desain", PROOF_LOCKED: "Menunggu DP", DP_PAID: "Slot terkunci", PREFLIGHT: "Pemeriksaan file",
  PRODUCTION: "Produksi", QC_APPROVED: "Lolos QC, menunggu pelunasan", FINAL_PAID: "Lunas, siap kirim", DISPATCHED: "Dikirim", DONE: "Selesai", CANCELLED: "Dibatalkan",
};
export const isEditable = (s: Status) => s === "DRAFT" || s === "DESIGNING";

export const MOODS = ["luxury", "corporate", "botanical", "nusantara", "romantic", "arabesque", "celestial", "retro"] as const;
export type Mood = (typeof MOODS)[number];
export const PATTERNS = ["none", "deco", "facet", "botanical", "kawung", "floral", "arabesque", "celestial", "sunburst", "mendung", "terrazzo", "parang", "truntum", "songket", "rattan", "guilloche", "wave", "quatrefoil", "hexagon", "herringbone", "palm"] as const;
export const LAYOUTS = ["center", "band", "frame", "plaque", "arch", "medallion"] as const;
/** Aksara sambung dan tulisan tangan; paling indah untuk nama dan inisial. */
export const HAND_FONTS = ["script", "allura", "alexbrush", "pinyon", "parisienne", "dancing", "sacramento", "delafield", "caveat"] as const;
export const PRINT_FONTS = ["serif", "playfair", "italiana", "roman", "poiret", "sans", "mono"] as const;
export const FONTS = [...HAND_FONTS, ...PRINT_FONTS] as const;
export const isHand = (f: Design["font"]) => (HAND_FONTS as readonly string[]).includes(f);
export const PATTERN_LABEL: Record<(typeof PATTERNS)[number], string> = { none: "Polos", deco: "Art deco", facet: "Faset", botanical: "Daun", kawung: "Kawung", floral: "Bunga", arabesque: "Arabesque", celestial: "Bintang", sunburst: "Sinar", mendung: "Megamendung", terrazzo: "Terrazzo", parang: "Parang", truntum: "Truntum", songket: "Songket", rattan: "Anyam rotan", guilloche: "Guilloche", wave: "Gelombang", quatrefoil: "Kisi kelopak", hexagon: "Segi enam", herringbone: "Tulang ikan", palm: "Palem" };
export const FONT_LABEL: Record<(typeof FONTS)[number], string> = { 
  script: "Great Vibes", allura: "Allura", alexbrush: "Alex Brush", pinyon: "Pinyon", parisienne: "Parisienne", dancing: "Dancing", sacramento: "Sacramento", delafield: "Tanda tangan", caveat: "Catatan",
  serif: "Klasik", playfair: "Playfair", italiana: "Italiana", roman: "Romawi", poiret: "Art deco", sans: "Modern", mono: "Teknis",
};
export const CRESTS = ["ring", "wreath", "line", "entwined", "diamond", "seal"] as const;
export const CREST_LABEL: Record<(typeof CRESTS)[number], string> = { ring: "Cincin", wreath: "Karangan daun", line: "Garis tengah", entwined: "Bertaut", diamond: "Berlian", seal: "Segel" };

export type Design = {
  main: string; sub: string; mood: Mood;
  pattern: (typeof PATTERNS)[number]; layout: (typeof LAYOUTS)[number]; font: (typeof FONTS)[number];
  ink: string; accent: string; productColor: string;
  monogram: boolean; qr: string;
  /** Bentuk monogram; kosong = cincin (desain sebelum pilihan ini ada). */
  crest?: (typeof CRESTS)[number];
  /** Inisial pilihan pelanggan; kosong = diambil dari teks utama. */
  initials?: string;
  /** Hanya inisial dan subteks yang dicetak; teks utama tetap tersimpan. Berlaku bila monogram tampil. */
  initialsOnly?: boolean;
  logo: { id: string; width: number; height: number; /** Gambar AI: diberi tempat lebih besar daripada logo. */ ai?: boolean; /** Teknik yang aturannya sudah diterapkan ke gambar AI ini. */ technique?: Technique | null } | null;
};
/** Huruf monogram. "Raka Putra & Dinda Ayu" menjadi RD: satu huruf per orang, bukan per kata. */
export const initialsOf = (d: Pick<Design, "main" | "initials">) => {
  if (d.initials?.trim()) return d.initials.replace(/[^\p{L}\p{N}]/gu, "").toUpperCase().slice(0, 3);
  const first = (s: string) => s.match(/[\p{L}\p{N}]/u)?.[0]!.toUpperCase() ?? "";
  const people = d.main.split(/\s*[&+]\s*|\s+(?:dan|and)\s+/i).filter((s) => first(s));
  return (people.length > 1 ? people : d.main.split(/[^\p{L}\p{N}]+/u)).map(first).join("").slice(0, 2);
};
export const onlyInitials = (d: Design) => d.monogram && !d.logo && !!d.initialsOnly && !!initialsOf(d);
/** Semua tulisan yang benar-benar tercetak, untuk pemeriksaan proof. */
export const printed = (d: Design) => [d.monogram && !d.logo && initialsOf(d) ? `Inisial ${initialsOf(d)}` : "", onlyInitials(d) ? "" : d.main, d.sub].map((s) => s.trim()).filter(Boolean);
export type Flag = { level: "error" | "warn"; message: string };
export type Preflight = { score: number; flags: Flag[] };

export type OrderItem = { id: string; sku: PublicSku; technique: Technique; size: string; design: Design };
export type Order = {
  id: string; order_number: string; user_id: string; segment: Segment; target_date: string; total_budget: number; /** Termasuk PPN. */ total_price: number; ppn: number; /** Tarif yang dibekukan saat proof dikunci. */ tax: Vat | null;
  qty: number; packaging: string; status: Status; rev: number; tracking_number: string | null; created_at: string;
  items: OrderItem[];
};

export type Receipt = { by: string; note: string; photos: string[]; statements: string[]; at: string };

export const rupiah = (n: number) => "Rp " + (Math.round(n) || 0).toLocaleString("id-ID");
export const tanggal = (iso: string) =>
  new Date(iso.length === 10 ? iso + "T00:00:00Z" : iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: iso.length === 10 ? "UTC" : "Asia/Jakarta" });
export const waktu = (iso: string) => `${tanggal(iso)}, ${new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })} WIB`;
