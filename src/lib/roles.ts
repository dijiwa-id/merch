/** Semua hak akses tim. `:edit` selalu ikut membuka hak lihatnya. Mengatur tim dan peran hanya untuk CEO dan tidak bisa dibagikan. */
export const PERMS = {
  overview: ["Dashboard", "Ringkasan bisnis", "Penjualan, laba, dan kas"],
  operations: ["Dashboard", "Operasional", "Tenggat, beban mesin, dan stok menipis"],
  tasks: ["Papan kerja", "Papan kerja dan tugas", "Membuat, membagi, dan memindahkan tugas tim"],
  finance: ["Keuangan", "Lihat keuangan dan pajak", "Dashboard keuangan, semua laporan, biaya dan laba pesanan"],
  "finance:edit": ["Keuangan", "Catat transaksi", "Pembelian, biaya, pembatalan pesanan, pengembalian dana, tutup biaya, dan setoran pajak"],
  orders: ["Pesanan", "Semua pesanan", "Daftar, detail, kontak, dan pembayaran"],
  production: ["Pesanan", "Antrean mesin dan preflight", "Meloloskan berkas sampai produksi"],
  qc: ["Pesanan", "QC dan pengiriman", "Foto QC, nomor resi, dan alamat kirim"],
  inventory: ["Inventory", "Lihat inventory", "Termasuk harga dasar dan margin"],
  "inventory:edit": ["Inventory", "Ubah inventory", "Produk, harga, stok, dan barang masuk"],
  customers: ["Pelanggan", "Lihat pelanggan", "Nama, kontak, dan alamat"],
  "customers:edit": ["Pelanggan", "Atur ulang kata sandi klien", "Membuat tautan masuk ke akun klien"],
  content: ["Sistem", "Konten situs dan testimoni", "Mengubah dan menerbitkan halaman depan"],
  services: ["Sistem", "Layanan", "Kunci pembayaran dan AI, diminta kata sandi lagi"],
  settings: ["Sistem", "Pengaturan", "Kapasitas mesin, harga kemasan, dan pajak"],
} as const satisfies Record<string, readonly [string, string, string]>;
export type Perm = keyof typeof PERMS | "team";
export const ALL = [...Object.keys(PERMS), "team"] as Perm[];

/** Hanya hak yang dikenal; hak ubah menarik hak lihatnya. */
export const cleanPerms = (list: unknown): Perm[] => {
  const want = new Set(Array.isArray(list) ? list : []);
  for (const p of [...want]) if (typeof p === "string" && p.endsWith(":edit")) want.add(p.slice(0, -5));
  return (Object.keys(PERMS) as Perm[]).filter((p) => want.has(p));
};

export type Staff = { id: string | null; name: string; role: string; perms: Perm[] };
export const can = (me: Pick<Staff, "perms"> | null, ...any: Perm[]) => !!me && any.some((p) => me.perms.includes(p));

export const DASHBOARDS = [["/ops/overview", "Ringkasan bisnis", "overview"], ["/ops/overview/finance", "Keuangan", "finance"], ["/ops/overview/operations", "Operasional", "operations"]] as const;
const MENU: [string, string, ...Perm[]][] = [
  ["/ops/board", "Papan kerja", "tasks"], ["/ops/finance", "Keuangan", "finance"], ["/ops/orders", "Semua pesanan", "orders"], ["/ops/queue", "Antrean mesin", "production"], ["/ops/preflight", "Preflight", "production"], ["/ops/qc-dispatch", "QC & pengiriman", "qc"],
  ["/ops/inventory", "Inventory", "inventory"], ["/ops/customers", "Pelanggan", "customers"], ["/ops/content", "Konten situs", "content"], ["/ops/testimonials", "Testimoni", "content"], ["/ops/services", "Layanan", "services"], ["/ops/settings", "Pengaturan", "settings"], ["/ops/team", "Tim & peran", "team"],
];
/** Menu tim: hanya halaman yang boleh dibuka. */
export const menuOf = (me: Staff) => {
  const dash = DASHBOARDS.find(([, , p]) => can(me, p));
  return [...(dash ? [{ href: dash[0] as string, label: "Dashboard" }] : []), ...MENU.filter(([, , ...p]) => can(me, ...p)).map(([href, label]) => ({ href, label }))];
};
/** Halaman pertama sesudah masuk. */
export const homeOf = (me: Staff) => menuOf(me)[0]?.href ?? "/ops/account";
/** Preflight dan produksi dikerjakan bagian produksi; foto QC, resi, dan penerimaan oleh QC. */
export const stepPerm = (to: unknown): Perm => (to === "PREFLIGHT" || to === "PRODUCTION" ? "production" : "qc");
