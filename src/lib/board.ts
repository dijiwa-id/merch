import type { Status } from "./types.ts";

export const COLUMNS = { TODO: "Rencana", DOING: "Dikerjakan", REVIEW: "Ditinjau", DONE: "Selesai" } as const;
export type Column = keyof typeof COLUMNS;
export const KINDS = { DESIGN: "Desain", PURCHASE: "Pengadaan", PRODUCTION: "Produksi", QC: "QC", SHIPPING: "Pengiriman", CUSTOMER: "Klien", MARKETING: "Pemasaran", FINANCE: "Keuangan", GENERAL: "Umum" } as const;
export type Kind = keyof typeof KINDS;
export const PRIORITIES = { HIGH: "Mendesak", NORMAL: "Normal", LOW: "Rendah" } as const;
export type Priority = keyof typeof PRIORITIES;
export type Check = { text: string; done: boolean };
export type Task = { id: string; title: string; note: string; kind: Kind; status: Column; priority: Priority; due_date: string | null; order_id: string | null; order_number: string | null; assignee_id: string | null; assignee: string | null; auto_key: string | null; checklist: Check[]; rev: number; comments: number };

/** Tugas standar tiap pesanan. Mulai dan selesai mengikuti status pesanan; `at` = bagian waktu dari DP sampai tanggal kirim; null = tanggal tiba. */
export const PLAN: { key: string; title: string; kind: Kind; start: Status; end: Status; at: number | null; checklist: string[] }[] = [
  { key: "preflight", title: "Periksa berkas cetak", kind: "DESIGN", start: "PREFLIGHT", end: "PRODUCTION", at: 0.15, checklist: ["Ejaan nama dan tanggal sesuai Final Proof", "Ukuran dan resolusi berkas benar", "Warna sesuai teknik cetak"] },
  { key: "supply", title: "Siapkan barang dan kemasan", kind: "PURCHASE", start: "DP_PAID", end: "PRODUCTION", at: 0.3, checklist: ["Jumlah barang termasuk cadangan reject", "Kemasan tersedia", "Nota vendor dicatat"] },
  { key: "make", title: "Produksi sesuai Final Proof", kind: "PRODUCTION", start: "PRODUCTION", end: "QC_APPROVED", at: 0.8, checklist: ["Contoh pertama dicocokkan dengan Final Proof", "Semua unit selesai", "Foto QC diambil"] },
  { key: "settle", title: "Ingatkan pelunasan", kind: "CUSTOMER", start: "QC_APPROVED", end: "FINAL_PAID", at: 0.9, checklist: [] },
  { key: "ship", title: "Kemas dan kirim", kind: "SHIPPING", start: "FINAL_PAID", end: "DISPATCHED", at: 1, checklist: ["Jumlah dihitung ulang", "Alamat dan telepon dicocokkan", "Nomor resi diisi"] },
  { key: "after", title: "Pastikan diterima dan minta testimoni", kind: "CUSTOMER", start: "DISPATCHED", end: "DONE", at: null, checklist: [] },
];
