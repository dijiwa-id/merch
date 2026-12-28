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
  moq: number; base_hpp: number; margin_pct: number; reject_buffer_pct: number;
  print_area_spec: PrintArea; lead_time_days: number; is_active: boolean;
};
/** SKU tanpa angka biaya: satu-satunya bentuk yang boleh sampai ke browser pelanggan. */
export type PublicSku = Omit<Sku, "base_hpp" | "margin_pct" | "reject_buffer_pct" | "techniques" | "sizes"> & {
  techniques: Technique[]; sizes: string[];
};
export type Packaging = { code: string; name: string; hpp: number };

export const STATUSES = ["DRAFT", "DESIGNING", "PROOF_LOCKED", "DP_PAID", "PREFLIGHT", "PRODUCTION", "QC_APPROVED", "FINAL_PAID", "DISPATCHED", "DONE"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = {
  DRAFT: "Draft", DESIGNING: "Tahap desain", PROOF_LOCKED: "Menunggu DP", DP_PAID: "Slot terkunci", PREFLIGHT: "Pemeriksaan file",
  PRODUCTION: "Produksi", QC_APPROVED: "Lolos QC, menunggu pelunasan", FINAL_PAID: "Lunas, siap kirim", DISPATCHED: "Dikirim", DONE: "Selesai",
};
export const isEditable = (s: Status) => s === "DRAFT" || s === "DESIGNING";

export const MOODS = ["luxury", "corporate", "botanical", "nusantara", "romantic", "arabesque", "celestial", "retro"] as const;
export type Mood = (typeof MOODS)[number];
export const PATTERNS = ["none", "deco", "facet", "botanical", "kawung", "floral", "arabesque", "celestial", "sunburst", "mendung", "terrazzo", "parang", "truntum", "songket", "rattan", "guilloche", "wave", "quatrefoil", "hexagon", "herringbone", "palm"] as const;
export const LAYOUTS = ["center", "band", "frame", "plaque", "arch", "medallion"] as const;
export const FONTS = ["serif", "sans", "mono", "script", "roman"] as const;

export type Design = {
  main: string; sub: string; mood: Mood;
  pattern: (typeof PATTERNS)[number]; layout: (typeof LAYOUTS)[number]; font: (typeof FONTS)[number];
  ink: string; accent: string; productColor: string;
  monogram: boolean; qr: string;
  logo: { id: string; width: number; height: number; /** Gambar AI: diberi tempat lebih besar daripada logo. */ ai?: boolean } | null;
};
export type Flag = { level: "error" | "warn"; message: string };
export type Preflight = { score: number; flags: Flag[] };

export type OrderItem = { id: string; sku: PublicSku; technique: Technique; size: string; design: Design };
export type Order = {
  id: string; order_number: string; user_id: string; segment: Segment; target_date: string; total_budget: number; total_price: number;
  qty: number; packaging: string; status: Status; rev: number; tracking_number: string | null; created_at: string;
  items: OrderItem[];
};

export const rupiah = (n: number) => "Rp " + Math.round(n).toLocaleString("id-ID");
export const tanggal = (iso: string) =>
  new Date(iso.length === 10 ? iso + "T00:00:00Z" : iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: iso.length === 10 ? "UTC" : "Asia/Jakarta" });
