import "server-only";
import { createHash } from "node:crypto";
import { cache } from "react";
import { DEFAULTS, SECTIONS, isSection, type Content, type SectionId } from "./content.ts";
import { query } from "./db.ts";
import { clean } from "./fields.ts";
import { HttpError, email } from "./http.ts";
import { FEE_TABLE } from "./legal.ts";
import { SEGMENTS } from "./types.ts";

type Row = { section: SectionId; live: object | null; draft: object | null; updated_at: Date };
const rows = cache(() => query<Row>("SELECT * FROM content"));

/** `draft`: pratinjau admin, berisi perubahan yang belum terbit. */
export const getContent = cache(async (draft = false): Promise<Content> => {
  const out: Record<string, object> = { ...DEFAULTS };
  for (const r of await rows()) if (isSection(r.section)) out[r.section] = { ...DEFAULTS[r.section], ...((draft && r.draft) || r.live) };
  // Susunan yang disimpan sebelum sebuah bagian ada tidak boleh menyembunyikan bagian baru itu.
  const { blocks } = out.layout as Content["layout"];
  out.layout = { blocks: [...blocks, ...DEFAULTS.layout.blocks.filter((d) => !blocks.some((b) => b.id === d.id))] };
  // Begitu juga isian yang baru ditambahkan di dalam halaman segmen.
  const pages = out.segments as Content["segments"];
  out.segments = Object.fromEntries(SEGMENTS.map((s) => [s, { ...DEFAULTS.segments[s], ...pages[s] }]));
  return out as Content;
});
export const contentRows = rows;
/** Urutan kunci bisa berbeda antara isi bawaan dan isi dari database; versinya tidak boleh ikut berbeda. */
const sorted = (v: unknown): unknown => (Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)]) : v);
/** Berubah setiap kali isi ketentuan proof atau Syarat & Ketentuan berubah. */
export const termsVersion = ({ documents, legal }: Pick<Content, "documents" | "legal">) => createHash("sha256").update(JSON.stringify([documents.terms, legal].map(sorted))).digest("hex").slice(0, 10).toUpperCase();

function section(id: string): SectionId {
  if (!isSection(id)) throw new HttpError(404, "Bagian tidak ditemukan.");
  return id;
}
export async function saveDraft(id: string, raw: unknown) {
  const s = section(id), v = clean(SECTIONS[s].fields, raw);
  if (s === "layout" && new Set(v.blocks.map((b: { id: string }) => b.id)).size !== v.blocks.length) throw new HttpError(400, "Bagian tidak boleh dobel.");
  if (s === "legal" && v.sections.filter((x: { text: string }) => x.text.includes(FEE_TABLE)).length !== 1) throw new HttpError(400, `${FEE_TABLE} harus ada tepat di satu pasal, supaya pelanggan melihat biaya pembatalan.`);
  if (s === "footer" || s === "documents") v.email = email(v.email);
  await query("INSERT INTO content (section,draft) VALUES ($1,$2) ON CONFLICT (section) DO UPDATE SET draft=EXCLUDED.draft, updated_at=NOW()", [s, JSON.stringify(v)]);
}
/** Semua draf terbit bersamaan, supaya beranda tidak pernah tampil setengah berubah. */
export const publish = () => query("UPDATE content SET live=draft, draft=NULL, updated_at=NOW() WHERE draft IS NOT NULL");
export const discard = () => query("UPDATE content SET draft=NULL WHERE draft IS NOT NULL");
