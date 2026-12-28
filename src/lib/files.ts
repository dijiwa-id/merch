import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { DATA_DIR, query } from "./db.ts";
import { GLB_MIME, checkGlb } from "./glb.ts";
import { HttpError } from "./http.ts";

const DIR = path.join(DATA_DIR, "files");

/** Tipe dan ukuran dibaca dari isi berkas, bukan dari nama atau header kiriman. SVG sengaja ditolak (bisa memuat skrip). */
export function sniff(b: Buffer): { mime: string; width: number; height: number } | null {
  if (b.length > 24 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return { mime: "image/png", width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.length > 30 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") {
    const kind = b.toString("latin1", 12, 16);
    if (kind === "VP8X") return { mime: "image/webp", width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
    if (kind === "VP8L") { const v = b.readUInt32LE(21); return { mime: "image/webp", width: (v & 0x3fff) + 1, height: ((v >>> 14) & 0x3fff) + 1 }; }
    if (kind === "VP8 ") return { mime: "image/webp", width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length && b[i] === 0xff; i += 2 + b.readUInt16BE(i + 2)) {
      const m = b[i + 1]!;
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { mime: "image/jpeg", width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
    }
  }
  return null;
}

/** Menghapus unggahan berumur lebih dari 7 hari yang ID-nya tidak disebut di baris mana pun. Semua tabel diperiksa, supaya tabel baru otomatis ikut terlindungi. */
export async function cleanFiles() {
  const tables = await query<{ name: string }>("SELECT quote_ident(tablename) AS name FROM pg_tables WHERE schemaname=current_schema() AND tablename<>'files'");
  const used = tables.map(({ name }) => `SELECT (regexp_matches(x::text, '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}', 'g'))[1] FROM ${name} x`).join(" UNION ");
  const gone = await query<{ id: string }>(`DELETE FROM files WHERE created_at < NOW() - INTERVAL '7 days' AND id::text NOT IN (${used}) RETURNING id`);
  for (const { id } of gone) await rm(path.join(DIR, id), { force: true });
  return gone.length;
}
let cleaned = 0;

const store = async (data: Buffer, mime: string, width = 0, height = 0) => {
  // Disk hanya bertambah lewat sini, jadi pembersihan harian cukup dipicu dari sini.
  if (Date.now() - cleaned > 86400_000) { cleaned = Date.now(); cleanFiles().catch((e) => console.error("Pembersihan berkas gagal", e)); }
  const id = randomUUID();
  // shortcut: berkas di disk lokal, pindah ke S3/R2 saat server lebih dari satu.
  await mkdir(DIR, { recursive: true });
  await writeFile(path.join(DIR, id), data);
  await query("INSERT INTO files (id,mime,width,height) VALUES ($1,$2,$3,$4)", [id, mime, width, height]);
  return id;
};
export async function saveModel(input: unknown) {
  if (!(input instanceof File)) throw new HttpError(400, "Berkas model belum dipilih.");
  if (input.size > 20 * 1048576) throw new HttpError(413, "Ukuran model maksimal 20 MB.");
  const data = Buffer.from(await input.arrayBuffer());
  checkGlb(data);
  return store(data, GLB_MIME);
}

export async function saveImage(input: unknown, maxMb: number) {
  if (!(input instanceof File)) throw new HttpError(400, "Berkas gambar belum dipilih.");
  if (input.size > maxMb * 1048576) throw new HttpError(413, `Ukuran berkas maksimal ${maxMb} MB.`);
  const data = Buffer.from(await input.arrayBuffer());
  const info = sniff(data);
  if (!info || !info.width || !info.height) throw new HttpError(415, "Gunakan gambar PNG, JPG, atau WebP.");
  return { id: await store(data, info.mime, info.width, info.height), ...info };
}

export async function getFile(id: string) {
  const [f] = await query<{ mime: string }>("SELECT mime FROM files WHERE id=$1", [id]);
  if (!f) throw new HttpError(404, "Berkas tidak ditemukan.");
  return { mime: f.mime, data: await readFile(path.join(DIR, id)) };
}
