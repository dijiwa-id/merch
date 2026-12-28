import { SEGMENTS, CRESTS, FONTS, LAYOUTS, MOODS, PATTERNS, type Design, type Profile } from "./types.ts";

/** Kesalahan yang pesannya aman ditampilkan ke pengguna. */
export class HttpError extends Error {
  constructor(public status: number, message: string, public data?: object) { super(message); }
}

/** Membungkus route handler: HttpError jadi JSON, sisanya dicatat dan disamarkan. */
export const route = <A extends unknown[]>(fn: (...args: A) => Promise<unknown>) => async (...args: A): Promise<Response> => {
  try {
    // Browser menandai permintaan dari situs lain, termasuk subdomain tetangga yang cookie-nya ikut terkirim. Midtrans dan alat server tidak mengirim tanda ini.
    const req = args[0];
    if (req instanceof Request && req.method !== "GET" && /^(cross-site|same-site)$/.test(req.headers.get("sec-fetch-site") ?? "")) throw new HttpError(403, "Permintaan dari situs lain ditolak.");
    const out = await fn(...args);
    return out instanceof Response ? out : Response.json(out ?? { ok: true });
  } catch (e) {
    if (e instanceof HttpError) return Response.json({ error: e.message, ...e.data }, { status: e.status });
    console.error(e);
    return Response.json({ error: "Terjadi kesalahan di server. Coba lagi sebentar." }, { status: 500 });
  }
};

const bad = (message: string): never => { throw new HttpError(400, message); };
export const body = async (req: Request): Promise<Record<string, any>> => {
  const v = await req.json().catch(() => null);
  return v && typeof v === "object" && !Array.isArray(v) ? v : bad("Isi permintaan tidak valid.");
};
export const form = (req: Request) => req.formData().catch(() => bad("Isi unggahan tidak valid."));
/** Alamat situs untuk tautan keluar. Di belakang proxy, `req.url` berisi localhost, dan header Host bisa dipalsukan. */
export const origin = (req: Request) => (process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : new URL(req.url).origin);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
export const uuid = (v: unknown) => (isUuid(v) ? v : bad("ID tidak valid."));
export const int = (v: unknown, min: number, max: number, name: string) =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : bad(`${name} harus antara ${min.toLocaleString("id-ID")} dan ${max.toLocaleString("id-ID")}.`);
export const oneOf = <T extends string>(v: unknown, list: readonly T[], name: string): T => (list.includes(v as T) ? (v as T) : bad(`${name} tidak valid.`));
export const text = (v: unknown, max: number, name: string, min = 0) => {
  // Karakter nol tidak bisa disimpan PostgreSQL.
  const s = typeof v === "string" && !v.includes("\0") ? v.trim() : bad(`${name} tidak valid.`);
  return s.length >= min && s.length <= max ? s : bad(`${name} harus ${min}-${max} karakter.`);
};
/** Nomor telepon dalam bentuk internasional; awalan 0, 62, atau 8 dianggap Indonesia. */
export const phone = (v: unknown) => {
  const s = text(v, 25, "Nomor WhatsApp").replace(/[\s().-]/g, "").replace(/^(?:0|62|(?=8))/, "+62");
  return /^\+(?:62[2-9]\d{7,11}|(?!62)[1-9]\d{7,14})$/.test(s) ? s : bad("Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.");
};
export const email = (v: unknown) => {
  const s = text(v, 254, "Email").toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) ? s : bad("Email tidak valid. Contoh: nama@email.com.");
};
export const password = (v: unknown) => (typeof v === "string" && v.length >= 8 && v.length <= 200 ? v : bad("Kata sandi minimal 8 karakter."));
/** Hanya jalur di situs ini, supaya tautan masuk tidak bisa melempar pelanggan ke situs lain. */
export const nextPath = (v: unknown) => (typeof v === "string" && /^\/\w[\w/?=&%.-]*$/.test(v) ? v : "/orders");
export const profile = (b: Record<string, any>): Profile => {
  if (b.consent !== "yes") bad("Setujui pemakaian data dulu.");
  return { name: text(b.name, 120, "Nama lengkap", 2), phone: phone(b.phone), email: email(b.email), company: text(b.company ?? "", 120, "Perusahaan"), address: text(b.address ?? "", 500, "Alamat") };
};
export const hex = (v: unknown, name = "Warna") => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : bad(`${name} tidak valid.`));
export const date = (v: unknown) =>
  typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v) ? v : bad("Tanggal tidak valid.");
const url = (v: unknown) => {
  const s = text(v, 200, "Tautan QR");
  if (!s) return "";
  const ok = URL.canParse(s) && /^https?:$/.test(new URL(s).protocol);
  return ok ? s : bad("Tautan QR harus diawali https://");
};

export const brief = (b: Record<string, any>) => ({
  segment: oneOf(b.segment, SEGMENTS, "Segmen"),
  budget: int(b.budget, 500_000, 2_000_000_000, "Budget"),
  qty: int(b.qty, 1, 20_000, "Kuantitas"),
  targetDate: date(b.targetDate),
  sku: b.sku ? text(b.sku, 32, "Produk") : null,
});

/** Bentuk desain dari klien; `logo` diisi server dari tabel files, bukan dari angka kiriman klien. */
export const design = (d: any): Omit<Design, "logo"> & { logoId: string | null } => {
  if (!d || typeof d !== "object") bad("Desain tidak valid.");
  return {
    main: text(d.main, 28, "Teks utama"), sub: text(d.sub, 32, "Subteks"),
    mood: oneOf(d.mood, MOODS, "Mood"), pattern: oneOf(d.pattern, PATTERNS, "Motif"), layout: oneOf(d.layout, LAYOUTS, "Tata letak"), font: oneOf(d.font, FONTS, "Huruf"),
    ink: hex(d.ink), accent: hex(d.accent), productColor: hex(d.productColor), monogram: d.monogram === true, crest: oneOf(d.crest ?? "ring", CRESTS, "Bentuk monogram"), initials: text(d.initials ?? "", 5, "Inisial"), initialsOnly: d.initialsOnly === true, qr: url(d.qr ?? ""),
    logoId: d.logo?.id ? uuid(d.logo.id) : null,
  };
};
