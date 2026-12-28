import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Tx } from "./db.ts";

/** Kunci yang boleh diatur dari /ops/services. Sisanya (database, kata sandi, alamat situs) hanya dari .env. */
export const CONFIG_KEYS = ["MIDTRANS_SERVER_KEY", "MIDTRANS_PRODUCTION", "GEMINI_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "N8N_WEBHOOK_URL", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "N8N_CHAT_URL"] as const;
export const CALLBACK = "/api/v1/auth/google/callback";
export const TOKEN_URL = "https://oauth2.googleapis.com/token";
export type ConfigKey = (typeof CONFIG_KEYS)[number];

// shortcut: tiap proses server memegang salinannya sendiri, muat ulang berkala begitu server lebih dari satu.
// Di globalThis karena Next memuat modul ini terpisah untuk halaman, API, dan instrumentation. null = tersimpan tetapi tidak bisa dibuka.
const g = globalThis as { __djwConfig?: Map<string, string | null> };

function secret(dir: string) {
  if (process.env.SETTINGS_KEY) return createHash("sha256").update(process.env.SETTINGS_KEY).digest();
  const file = path.join(dir, "settings.key");
  try { return Buffer.from(readFileSync(file, "utf8"), "hex"); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; }
  mkdirSync(dir, { recursive: true });
  const key = randomBytes(32);
  writeFileSync(file, key.toString("hex"), { mode: 0o600, flag: "wx" });
  return key;
}
// Nama kunci ikut diautentikasi, jadi isi satu baris tidak bisa dipindah ke baris lain.
export function seal(dir: string, name: string, value: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", secret(dir), iv).setAAD(Buffer.from(name));
  return Buffer.concat([iv, c.update(value, "utf8"), c.final(), c.getAuthTag()]).toString("base64");
}
function open(dir: string, name: string, sealed: string) {
  const b = Buffer.from(sealed, "base64"), d = createDecipheriv("aes-256-gcm", secret(dir), b.subarray(0, 12)).setAAD(Buffer.from(name)).setAuthTag(b.subarray(-16));
  return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]).toString("utf8");
}

export async function loadConfig(t: Tx, dir: string) {
  const rows = await t.query<{ key: string; value: string }>("SELECT key, value FROM settings");
  g.__djwConfig = new Map(rows.map((r) => {
    try { return [r.key, open(dir, r.key, r.value)]; } catch { console.error(`Pengaturan ${r.key} tidak bisa dibuka: kunci enkripsi berubah. Isi ulang di /ops/services.`); return [r.key, null]; }
  }));
}
const stored = () => {
  // Lebih baik gagal daripada menganggap Midtrans belum diatur lalu membuka pembayaran simulasi.
  if (!g.__djwConfig) throw new Error("Pengaturan layanan belum dimuat dari database.");
  return g.__djwConfig;
};
export const cfg = (key: ConfigKey) => (stored().has(key) ? (stored().get(key) ?? "") : (process.env[key] ?? ""));
export const cfgSource = (key: ConfigKey): "saved" | "broken" | "env" | "none" => (stored().has(key) ? (stored().get(key) === null ? "broken" : "saved") : process.env[key] ? "env" : "none");
