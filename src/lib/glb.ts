import { HttpError } from "./http.ts";

export const GLB_MIME = "model/gltf-binary";
const MAX_TRIS = 400_000;
const bad = (m: string): never => { throw new HttpError(415, m); };

/** Menolak model yang tidak bisa dipakai viewer, dengan alasan yang bisa diperbaiki pembuat model. */
export function checkGlb(b: Buffer) {
  if (b.length < 20 || b.toString("latin1", 0, 4) !== "glTF" || b.readUInt32LE(4) !== 2 || b.toString("latin1", 16, 20) !== "JSON") bad("Berkas bukan GLB (glTF 2.0). Ekspor sebagai .glb, bukan .gltf, .obj, atau .fbx.");
  const end = 20 + b.readUInt32LE(12);
  if (b.readUInt32LE(8) > b.length || end > b.length) bad("Berkas GLB terpotong. Unggah ulang.");
  let j: any;
  try { j = JSON.parse(b.toString("utf8", 20, end)); } catch { return bad("Isi GLB rusak. Ekspor ulang modelnya."); }
  const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);
  const packed = list(j?.extensionsRequired).filter((e) => /draco|basisu/i.test(e));
  if (packed.length) bad(`Model memakai kompresi yang belum didukung (${packed.join(", ")}). Ekspor ulang tanpa kompresi.`);
  if ([...list(j?.buffers), ...list(j?.images)].some((x) => x?.uri !== undefined)) bad("Tekstur atau data model ada di luar berkas. Ekspor ulang dengan semuanya tertanam di dalam GLB.");
  const parts = list(j?.meshes).flatMap((m) => list(m?.primitives));
  const prints = parts.filter((p) => list(j.materials)[p?.material]?.name === "print");
  if (prints.length !== 1) bad(prints.length ? "Hanya boleh ada satu bidang dengan material bernama \"print\"." : "Area cetak tidak ditemukan. Beri material bernama \"print\" pada satu bidang tempat desain pelanggan dicetak.");
  if (prints[0].attributes?.TEXCOORD_0 === undefined) bad("Bidang \"print\" belum punya UV. Buat UV yang memenuhi kotak 0-1.");
  const tris = parts.reduce((n, p) => n + (list(j.accessors)[p?.indices ?? p?.attributes?.POSITION]?.count ?? 0) / 3, 0);
  if (tris > MAX_TRIS) bad(`Model terlalu berat (${Math.round(tris / 1000)} ribu segitiga). Maksimal ${MAX_TRIS / 1000} ribu supaya lancar di HP.`);
}
