import "server-only";
import { access, constants } from "node:fs/promises";
import { cfg, cfgSource, loadConfig, seal, type ConfigKey } from "./config.ts";
import { DATA_DIR, query, tx } from "./db.ts";
import { HttpError, text } from "./http.ts";
import { payMode } from "./payments.ts";

export type KeyField = { k: ConfigKey; label: string; type: "secret" | "url" | "flag"; help?: string };
type Values = Partial<Record<ConfigKey, string>>;
type Service = { id: string; group: string; name: string; about: string; link?: string; keys: KeyField[]; /** Melempar HttpError dengan alasan bila gagal; hasilnya catatan singkat. */ test: (v: (k: ConfigKey) => string) => Promise<string> };

const call = async (who: string, url: string, init: RequestInit = {}) => {
  try { return await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(10_000) }); }
  catch { throw new HttpError(502, `${who} tidak bisa dihubungi. Periksa koneksi server lalu coba lagi.`); }
};
/** Hanya membaca daftar model: tidak memakai kuota gambar. */
const models = (who: string, url: string, headers: (key: string) => Record<string, string>, k: ConfigKey) => async (v: (k: ConfigKey) => string) => {
  const res = await call(who, url, { headers: headers(v(k)) });
  if (res.ok) return "Kunci diterima.";
  if (res.status === 429) return "Kunci diterima, tetapi kuotanya sedang habis.";
  throw new HttpError(422, [400, 401, 403].includes(res.status) ? `${who} menolak kunci ini. Periksa salinannya dan izin aksesnya.` : `${who} menjawab dengan kesalahan ${res.status}. Coba lagi nanti.`);
};

const SERVICES: Service[] = [
  { id: "midtrans", group: "Pembayaran", name: "Midtrans", about: "Menerima DP, pelunasan, dan pembelian kredit AI lewat QRIS, transfer, e-wallet, dan kartu.", link: "https://dashboard.midtrans.com", keys: [
    { k: "MIDTRANS_SERVER_KEY", label: "Server Key", type: "secret", help: "Dashboard Midtrans, Settings, Access Keys. Jangan pakai Client Key." }, { k: "MIDTRANS_PRODUCTION", label: "Mode produksi (menerima uang asli)", type: "flag", help: "Kosongkan untuk sandbox. Mengganti mode membatalkan tagihan yang belum dibayar." }],
    async test(v) {
      const live = v("MIDTRANS_PRODUCTION") === "1";
      const res = await call("Midtrans", `https://api.${live ? "" : "sandbox."}midtrans.com/v2/tes-koneksi-dijiwa/status`, { headers: { Accept: "application/json", Authorization: "Basic " + Buffer.from(v("MIDTRANS_SERVER_KEY") + ":").toString("base64") } });
      const code = String(((await res.json().catch(() => ({}))) as { status_code?: string }).status_code ?? res.status);
      if (code === "404") return `Kunci diterima di mode ${live ? "produksi" : "sandbox"}.`; // transaksi tes memang tidak ada
      throw new HttpError(422, code === "401" ? `Midtrans menolak kunci ini di mode ${live ? "produksi" : "sandbox"}. Periksa kunci dan modenya.` : `Midtrans menjawab dengan kesalahan ${code}. Coba lagi nanti.`);
    } },
  { id: "gemini", group: "Kecerdasan buatan", name: "Google Gemini", about: "Gambar AI di Studio 3D.", link: "https://aistudio.google.com/apikey", keys: [{ k: "GEMINI_API_KEY", label: "API key", type: "secret" }],
    test: models("Gemini", "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", (key) => ({ "x-goog-api-key": key }), "GEMINI_API_KEY") },
  { id: "openai", group: "Kecerdasan buatan", name: "OpenAI", about: "Gambar AI di Studio 3D.", link: "https://platform.openai.com/api-keys", keys: [{ k: "OPENAI_API_KEY", label: "API key", type: "secret" }],
    test: models("OpenAI", "https://api.openai.com/v1/models", (key) => ({ Authorization: `Bearer ${key}` }), "OPENAI_API_KEY") },
  { id: "claude", group: "Kecerdasan buatan", name: "Claude", about: "Empat usulan konsep desain dan gambar AI vektor. Tanpa kunci, konsep berasal dari pustaka bawaan.", link: "https://platform.claude.com/settings/keys", keys: [{ k: "ANTHROPIC_API_KEY", label: "API key", type: "secret" }],
    test: models("Claude", "https://api.anthropic.com/v1/models?limit=1", (key) => ({ "x-api-key": key, "anthropic-version": "2023-06-01" }), "ANTHROPIC_API_KEY") },
  { id: "n8n", group: "Otomasi", name: "n8n", about: "Menerima setiap perubahan status pesanan, misalnya untuk dikirim ke WhatsApp atau email.", link: "https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/", keys: [{ k: "N8N_WEBHOOK_URL", label: "Alamat webhook (Production URL)", type: "url", help: "Tes koneksi mengirim satu kejadian berisi event: test." }],
    async test(v) {
      const res = await call("n8n", v("N8N_WEBHOOK_URL"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: "test" }) });
      if (res.ok) return "Kejadian tes diterima.";
      throw new HttpError(422, res.status === 404 ? "Webhook tidak ditemukan. Pastikan alur kerjanya aktif dan memakai Production URL." : `n8n menjawab dengan kesalahan ${res.status}.`);
    } },
];
const find = (id: string) => SERVICES.find((s) => s.id === id) ?? (() => { throw new HttpError(404, "Layanan tidak ditemukan."); })();

/** Petunjuk untuk mengenali kunci tanpa membukanya. */
const hint = (f: KeyField) => { const v = cfg(f.k); return !v ? "" : f.type === "url" ? (URL.canParse(v) ? new URL(v).host : "") : f.type === "secret" ? `••••${v.length >= 16 ? v.slice(-4) : ""}` : v; };
export const serviceViews = () => SERVICES.map(({ test: _, keys, ...s }) => ({ ...s, on: !!cfg(keys[0]!.k), source: cfgSource(keys[0]!.k), keys: keys.map((f) => ({ ...f, hint: hint(f) })) }));
export type ServiceView = ReturnType<typeof serviceViews>[number];

export async function testService(id: string) {
  const s = find(id);
  if (!cfg(s.keys[0]!.k)) throw new HttpError(409, "Layanan ini belum diatur.");
  return { note: await s.test(cfg) };
}

/** Menyimpan hanya setelah penyedianya menerima kunci itu. Kolom rahasia yang kosong berarti tetap memakai yang lama. */
export async function saveService(id: string, raw: Record<string, unknown>) {
  const s = find(id), next: Values = {};
  for (const f of s.keys) {
    if (f.type === "flag") { next[f.k] = raw[f.k] === true ? "1" : "0"; continue; }
    const v = text(raw[f.k] ?? "", 500, f.label) || cfg(f.k);
    if (!v) throw new HttpError(400, `${f.label} belum diisi.`);
    if (f.type === "url" ? !URL.canParse(v) || !/^https?:$/.test(new URL(v).protocol) : !/^[\x21-\x7e]{8,}$/.test(v)) throw new HttpError(400, `${f.label} tidak valid. Salin ulang tanpa spasi.`);
    next[f.k] = v;
  }
  const note = await s.test((k) => next[k] ?? "");
  await store(async (t) => { for (const [k, v] of Object.entries(next)) await t.query("INSERT INTO settings (key,value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=NOW()", [k, seal(DATA_DIR, k, v)]); });
  return { note };
}
/** Kembali ke isi .env, kalau ada. */
export const resetService = (id: string) => { const keys = find(id).keys.map((f) => f.k); return store((t) => t.query("DELETE FROM settings WHERE key = ANY($1)", [keys])); };

async function store(write: Parameters<typeof tx>[0]) {
  const before = payMode();
  await tx(write);
  await loadConfig({ query }, DATA_DIR);
  // Tautan bayar dari mode lama tidak bisa dilunasi lagi; pelanggan mendapat tagihan baru saat menekan Bayar.
  if (payMode() !== before) await query("UPDATE payments SET status='EXPIRED' WHERE status='PENDING'");
}

export type Check = { name: string; state: "ok" | "warn" | "bad"; note: string };
export async function systemChecks(): Promise<Check[]> {
  const e = process.env, from = Date.now();
  const db = await query<{ v: string }>("SELECT version() AS v").then(([r]) => ({ v: r!.v.match(/PostgreSQL ([\d.]+)/)?.[1] ?? "", ms: Date.now() - from })).catch(() => null);
  const [files] = await query<{ n: number }>("SELECT COUNT(*)::int AS n FROM files");
  const writable = await access(DATA_DIR, constants.W_OK).then(() => true, () => false);
  const https = !!e.SITE_URL && URL.canParse(e.SITE_URL) && new URL(e.SITE_URL).protocol === "https:";
  const strong = !!e.ADMIN_PASSWORD && [e.ADMIN_PASSWORD, e.OPS_PASSWORD ?? ""].every((p) => !p || p.length >= 12);
  return [
    { name: "Database", state: db ? "ok" : "bad", note: db ? `PostgreSQL ${db.v} ${e.DATABASE_URL ? "di server terpisah" : "tertanam (PGlite), untuk satu server"}, menjawab dalam ${db.ms} ms` : "Tidak menjawab" },
    { name: "Penyimpanan berkas", state: writable ? "ok" : "bad", note: writable ? `${files!.n} berkas di disk server` : "Folder data tidak bisa ditulis" },
    { name: "Alamat situs", state: https ? "ok" : "warn", note: https ? new URL(e.SITE_URL!).host : "SITE_URL di .env belum berisi alamat https. Tautan pembayaran dan reset kata sandi bisa mengarah ke alamat yang salah" },
    { name: "Kata sandi pemilik", state: strong ? "ok" : "warn", note: e.ADMIN_PASSWORD && !strong ? "ADMIN_PASSWORD atau OPS_PASSWORD kurang dari 12 karakter, terlalu mudah ditebak" : e.ADMIN_PASSWORD ? "Terpisah dari kata sandi bersama" : "ADMIN_PASSWORD di .env kosong, jadi siapa pun yang tahu kata sandi bersama bisa mengganti kunci pembayaran" },
  ];
}
