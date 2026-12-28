import { HttpError, hex, int, oneOf, text } from "./http.ts";

type Base = { k: string; label: string; help?: string };
/** Satu definisi untuk form admin dan pemeriksaan di server. */
export type Field = Base & (
  | { type: "text"; max: number; min?: number; suggest?: string[] }
  | { type: "area"; max: number; min?: number }
  | { type: "int"; min: number; max: number }
  | { type: "link" } | { type: "flag" }
  | { type: "image"; optional?: boolean }
  | { type: "model" }
  | { type: "color"; none: string }
  | { type: "pick"; options: [string, string][]; locked?: boolean }
  | { type: "list"; of: Field[]; item: string; min: number; max: number }
  | { type: "group"; of: Field[] });
export type Values = Record<string, any>;

const LINK = /^(?:\/(?![/\\])[\w/?=&%.#-]*|https:\/\/[^\s"<>\\]+)$/;
const IMAGE = /^\/(?:(?:photos|thumbs)\/[\w-]+\.webp|api\/v1\/files\/[0-9a-f-]{36})$/;
const bad = (m: string): never => { throw new HttpError(400, m); };

/** Hanya kunci yang dikenal yang lolos; pesan kesalahan menyebut letak isian. */
export function clean(fields: Field[], raw: unknown, at = ""): Values {
  if (!raw || typeof raw !== "object") bad(`${at || "Isian"} tidak valid.`);
  const one = (f: Field, v: unknown): unknown => {
    const name = at ? `${at}, ${f.label}` : f.label;
    switch (f.type) {
      case "text": case "area": return text(v ?? "", f.max, name, f.min ?? 0);
      case "int": return int(v, f.min, f.max, name);
      case "flag": return v === true;
      case "pick": return oneOf(v, f.options.map(([o]) => o), name);
      case "color": return v === null ? null : hex(v, name);
      case "link": { const s = text(v, 300, name, 1); return LINK.test(s) ? s : bad(`${name}: pakai alamat halaman seperti /catalog, atau tautan https://`); }
      case "image": return !v && f.optional ? null : typeof v === "string" && IMAGE.test(v) ? v : bad(`${name}: unggah gambar dulu.`);
      case "model": return !v ? null : typeof v === "string" && /^\/api\/v1\/files\/[0-9a-f-]{36}$/.test(v) ? v : bad(`${name}: unggah berkas GLB dulu.`);
      case "group": return clean(f.of, v, name);
      case "list": {
        if (!Array.isArray(v) || v.length < f.min || v.length > f.max) return bad(`${name} harus berisi ${f.min}-${f.max} ${f.item.toLowerCase()}.`);
        return v.map((x, i) => clean(f.of, x, `${name}, ${f.item} ${i + 1}`));
      }
    }
  };
  return Object.fromEntries(fields.map((f) => [f.k, one(f, (raw as Values)[f.k])]));
}

/** Isian kosong untuk baris daftar yang baru ditambahkan. */
export const blank = (fields: Field[]): Values => Object.fromEntries(fields.map((f) => [f.k,
  f.type === "int" ? Math.max(0, f.min) : f.type === "flag" ? true : f.type === "pick" ? f.options[0]![0] : f.type === "list" ? [] : f.type === "group" ? blank(f.of) : f.type === "image" || f.type === "model" || f.type === "color" ? null : ""]));
