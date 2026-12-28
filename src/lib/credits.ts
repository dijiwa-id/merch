import type { Technique } from "./types.ts";

// Harga contoh. Biaya API per gambar kira-kira $0,05-0,1 (Gemini, OpenAI) dan sampai $0,32 (Claude); jaga harga per kredit di atasnya.
export const PACKS = {
  kecil: { credits: 20, price: 29_000 },
  sedang: { credits: 60, price: 79_000 },
  besar: { credits: 150, price: 179_000 },
} as const;
export type Pack = keyof typeof PACKS;

export const IMAGE_MODELS = {
  gemini: { name: "Gemini", note: "Ilustrasi kaya warna", credits: 2 },
  openai: { name: "OpenAI", note: "Ilustrasi detail", credits: 2 },
  claude: { name: "Claude", note: "Vektor bersih, cocok untuk grafir", credits: 3 },
} as const;
export type ImageModel = keyof typeof IMAGE_MODELS;
export type AiImage = { id: string; width: number; height: number; prompt: string; /** Teknik yang aturannya dipakai saat gambar dibuat; null pada gambar lama. */ technique: Technique | null };
