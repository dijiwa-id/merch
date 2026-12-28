import { HttpError, oneOf, text } from "./http.ts";

export const PROVINCES = ["Aceh", "Sumatera Utara", "Sumatera Barat", "Riau", "Kepulauan Riau", "Jambi", "Bengkulu", "Sumatera Selatan", "Kepulauan Bangka Belitung", "Lampung", "Banten", "DKI Jakarta", "Jawa Barat", "Jawa Tengah", "DI Yogyakarta", "Jawa Timur", "Bali", "Nusa Tenggara Barat", "Nusa Tenggara Timur", "Kalimantan Barat", "Kalimantan Tengah", "Kalimantan Selatan", "Kalimantan Timur", "Kalimantan Utara", "Sulawesi Utara", "Gorontalo", "Sulawesi Tengah", "Sulawesi Barat", "Sulawesi Selatan", "Sulawesi Tenggara", "Maluku", "Maluku Utara", "Papua", "Papua Barat", "Papua Barat Daya", "Papua Tengah", "Papua Pegunungan", "Papua Selatan"] as const;
export type Shipping = { street: string; district: string; city: string; province: string; postal: string; landmark: string; map: string };

export const shipping = (b: Record<string, unknown>): Omit<Shipping, "map"> => {
  const street = text(b.street, 200, "Alamat jalan dan nomor", 8), district = text(b.district, 60, "Kecamatan", 3), city = text(b.city, 60, "Kota atau kabupaten", 3), province = oneOf(b.province, PROVINCES, "Provinsi"), postal = text(b.postal, 5, "Kode pos");
  if (!/^[1-9]\d{4}$/.test(postal)) throw new HttpError(400, "Kode pos harus 5 angka.");
  return { street, district, city, province, postal, landmark: text(b.landmark ?? "", 120, "Patokan") };
};
/** Satu baris untuk dokumen, tim, dan kurir. */
export const addressLine = (s: Omit<Shipping, "map">) => `${s.street}, Kec. ${s.district}, ${s.city}, ${s.province} ${s.postal}${s.landmark && ` (Patokan: ${s.landmark})`}`;

export type Point = { url: string; /** Untuk pratinjau peta; kosong kalau tautan sah tetapi titiknya belum terbaca. */ q: string };
const N = String.raw`(-?\d{1,3}(?:\.\d+)?)`;
const FORMS = [new RegExp(`!3d${N}!4d${N}`), new RegExp(`^\\s*\\(?${N}\\s*[,;]\\s*${N}\\)?\\s*$`), new RegExp(`[?&](?:q|query|ll|destination|center)=(?:loc:)?${N},\\+?\\s*${N}`), new RegExp(`/(?:search|place|dir)/${N},\\+?${N}`), new RegExp(`@${N},${N}`)];
function coords(raw: string): Point | null {
  let s = raw; try { s = decodeURIComponent(raw); } catch { /* biarkan apa adanya */ }
  const m = FORMS.map((r) => s.match(r)).find(Boolean);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  if (!(lat >= -11.5 && lat <= 6.5 && lng >= 94.5 && lng <= 141.5)) throw new HttpError(400, "Titik itu berada di luar Indonesia. Periksa lagi titiknya di Google Maps.");
  const q = `${+lat.toFixed(6)},${+lng.toFixed(6)}`;
  return { url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`, q };
}
/** Hanya alamat Google Maps yang pernah dihubungi server atau disimpan. */
const mapsLink = (s: string) => {
  if (!URL.canParse(s)) return null;
  const u = new URL(s);
  return u.protocol === "https:" && !u.port && !u.username && (u.hostname === "maps.app.goo.gl" || (u.hostname === "goo.gl" && u.pathname.startsWith("/maps/")) || /^maps\.google\.(com|co\.id)$/.test(u.hostname) || (/^(www\.)?google\.(com|co\.id)$/.test(u.hostname) && u.pathname.startsWith("/maps"))) ? u : null;
};
const HELP = "Tempel tautan dari tombol Bagikan di Google Maps, atau koordinat seperti -6.914744, 107.609810.";

/** Membaca koordinat atau tautan Google Maps. Tautan pendek dibuka langkah demi langkah, tidak pernah keluar dari Google Maps. */
export async function mapPoint(v: unknown): Promise<Point> {
  // Aplikasi HP sering menyalin nama tempat bersama tautannya.
  const raw = text(v, 2000, "Titik Google Maps", 1), found = raw.match(/https?:\/\/\S+/)?.[0].replace(/^http:/, "https:") ?? raw;
  if (found === raw && !/^https:/.test(raw)) { const c = coords(raw); if (c) return c; }
  const first = mapsLink(found);
  if (!first) throw new HttpError(400, `Titik Google Maps belum terbaca. ${HELP}`);
  let at: URL | null = first, name = "";
  for (let hop = 0; at && hop < 5; hop++) {
    const c = coords(at.href); if (c) return c;
    name = at.searchParams.get("q") ?? at.searchParams.get("query") ?? (at.pathname.match(/\/maps\/(?:place|search)\/([^/@]+)/)?.[1] ?? "").replaceAll("+", " ") ?? "";
    if (name || !/goo\.gl$/.test(at.hostname)) break;
    let res: Response;
    try { res = await fetch(at, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(6_000) }); }
    catch { return { url: first.href, q: "" }; } // Google sedang tidak terjangkau: pesanan tidak boleh ikut tertahan.
    if (res.status === 404) throw new HttpError(400, `Tautan Google Maps itu tidak ditemukan. ${HELP}`);
    const to: string | null = res.headers.get("location");
    at = to && URL.canParse(to, at) ? mapsLink(new URL(to, at).href) : null;
  }
  if (!name && !/goo\.gl$/.test(first.hostname)) throw new HttpError(400, `Tautan itu belum menunjuk satu titik. ${HELP}`);
  try { name = decodeURIComponent(name); } catch { /* sudah berupa teks */ }
  return { url: first.href, q: name.slice(0, 200) };
}
