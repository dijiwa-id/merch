import type { Field } from "./fields.ts";
import { FEE_TABLE, GUIDE, LEGAL } from "./legal.ts";

const t = (k: string, label: string, max = 80, help?: string): Field => ({ k, label, type: "text", min: 1, max, help });
const a = (k: string, label: string, max = 300): Field => ({ k, label, type: "area", min: 1, max });
const img = (k: string, label: string): Field[] => [{ k, label, type: "image" }, { k: `${k}_alt`, label: `Keterangan ${label.toLowerCase()}`, type: "text", max: 160, help: "Dibacakan untuk tunanetra dan dipakai mesin pencari." }];
const link = (k: string, label: string): Field => ({ k, label, type: "link", help: "Contoh: /catalog atau https://…" });
const segment = (k: string, label: string): Field => ({ k, label, type: "group", of: [t("label", "Nama tab", 24)] });
const segmentPage = (k: string, label: string): Field => ({ k, label, type: "group", of: [a("headline", "Judul besar di hero", 90), a("intro", "Kalimat di bawah judul besar"), t("title", "Judul bagian produk"), { k: "points", label: "Keunggulan", type: "list", item: "Poin", min: 1, max: 6, of: [t("title", "Judul"), a("text", "Penjelasan")] }] });
/** Paling tinggi 50: biaya pembatalan tidak pernah melebihi DP yang sudah dibayar. */
const fee = (k: string, label: string): Field => ({ k, label, type: "int", min: 0, max: 50 });
const BLOCKS: [string, string][] = [["about", "Perkenalan"], ["offerings", "Pilihan utama"], ["steps", "Cara pesan"], ["cta", "Ajakan pesan"], ["testimonials", "Testimoni"], ["gallery", "Galeri paket"]];

/** Semua bagian yang bisa diedit di /ops/content. Menambah isian baru: tambahkan di sini dan di DEFAULTS. */
export const SECTIONS: Record<keyof typeof DEFAULTS, { title: string; about: string; fields: Field[] }> = {
  hero: { title: "Hero", about: "Bagian paling atas beranda. Judul besar halaman segmen ada di Halaman segmen", fields: [
    a("quote", "Kutipan besar", 140), { k: "author", label: "Sumber kutipan", type: "text", max: 80 }, a("text", "Kalimat penjelas"), t("button", "Teks tombol", 40),
    { k: "budget", label: "Budget awal (Rp)", type: "int", min: 2_000_000, max: 50_000_000 }, { k: "qty", label: "Jumlah penerima awal", type: "int", min: 50, max: 1000 },
    segment("WEDDING", "Tab pernikahan"), segment("CORPORATE", "Tab korporat"), segment("UMKM", "Tab UMKM")] },
  layout: { title: "Susunan beranda", about: "Urutan bagian, dan mana yang ditampilkan", fields: [
    { k: "blocks", label: "Bagian di bawah hero", type: "list", item: "Bagian", min: BLOCKS.length, max: BLOCKS.length, of: [{ k: "id", label: "Bagian", type: "pick", options: BLOCKS, locked: true }, { k: "show", label: "Tampilkan", type: "flag" }] }] },
  about: { title: "Perkenalan", about: "Tiga kolom foto di bawah hero", fields: [
    t("title", "Judul"), a("text", "Teks"), ...img("image1", "Foto kiri"), ...img("image2", "Foto tengah"), t("title2", "Judul kedua"), a("text2", "Teks kedua"), ...img("image3", "Foto kanan"), t("button", "Teks tombol", 40), link("href", "Tujuan tombol")] },
  offerings: { title: "Pilihan utama", about: "Tab kategori dengan foto besar", fields: [
    t("title", "Judul"), t("button", "Teks tautan", 40), { k: "items", label: "Kategori", type: "list", item: "Kategori", min: 1, max: 6, of: [t("tab", "Nama tab", 30), a("text", "Teks"), ...img("image", "Foto"), link("href", "Tujuan")] }] },
  steps: { title: "Cara pesan", about: "Langkah bernomor", fields: [t("title", "Judul", 120), { k: "items", label: "Langkah", type: "list", item: "Langkah", min: 1, max: 8, of: [t("title", "Judul"), a("text", "Penjelasan")] }] },
  cta: { title: "Ajakan pesan", about: "Banner gelap dengan tombol", fields: [t("title", "Judul", 120), { k: "image", label: "Foto latar", type: "image" }, t("button", "Teks tombol", 40), link("href", "Tujuan tombol")] },
  testimonials: { title: "Judul testimoni", about: "Isi testimoninya diatur di menu Testimoni", fields: [t("title", "Judul", 120)] },
  gallery: { title: "Galeri paket", about: "Foto paket yang bisa digeser, bergaya coverflow", fields: [
    t("title", "Judul", 120), a("text", "Teks"), t("button", "Teks tombol", 40), { k: "autoplay", label: "Bergeser otomatis", type: "flag" },
    { k: "items", label: "Foto", type: "list", item: "Foto", min: 1, max: 16, of: [...img("image", "Foto"), t("title", "Nama paket", 60), { k: "text", label: "Isi paket", type: "area", max: 160 }, link("href", "Tujuan tombol")] }] },
  segments: { title: "Halaman segmen", about: "Judul hero, judul, dan keunggulan di halaman Pernikahan, Korporat, dan UMKM", fields: [segmentPage("WEDDING", "Pernikahan"), segmentPage("CORPORATE", "Korporat"), segmentPage("UMKM", "UMKM")] },
  header: { title: "Menu atas", about: "Tampil di semua halaman publik", fields: [{ k: "links", label: "Menu", type: "list", item: "Menu", min: 1, max: 6, of: [t("label", "Teks", 24), link("href", "Tujuan")] }, t("button", "Teks tombol pesan", 24)] },
  catalog: { title: "Katalog", about: "Judul di halaman /catalog", fields: [t("title", "Judul besar", 70), a("text", "Kalimat penjelas")] },
  footer: { title: "Kaki halaman", about: "Tampil di semua halaman publik", fields: [
    a("text", "Tentang usaha"), { k: "email", label: "Email", type: "text", min: 5, max: 120 }, t("copyright", "Pemilik hak cipta"), { k: "links", label: "Tautan tambahan", type: "list", item: "Tautan", min: 0, max: 6, of: [t("label", "Teks", 30), link("href", "Tujuan")] }] },
  documents: { title: "Proof & invoice", about: "Identitas usaha dan ketentuan di dokumen PDF", fields: [
    t("name", "Nama usaha"), t("address", "Alamat usaha", 200), { k: "email", label: "Email", type: "text", min: 5, max: 120 }, { k: "phone", label: "Telepon (opsional)", type: "text", max: 40 }, { k: "npwp", label: "NPWP (opsional)", type: "text", max: 40 }, a("invoice_note", "Catatan di invoice"),
    { k: "terms", label: "Ketentuan persetujuan proof", type: "list", item: "Ketentuan", min: 1, max: 10, of: [t("title", "Judul", 60), a("text", "Isi", 240)] }] },
  legal: { title: "Syarat & Ketentuan", about: "Halaman /terms. Pesanan lama tetap memakai versi yang disetujui saat proof dikunci", fields: [
    t("title", "Judul"), a("intro", "Pembuka", 600), t("effective", "Berlaku sejak", 40),
    { k: "fees", label: "Biaya pembatalan (% dari total pesanan)", type: "group", of: [fee("DP_PAID", "Setelah DP, sebelum file diperiksa"), fee("PREFLIGHT", "Saat file diperiksa dan bahan disiapkan"), fee("PRODUCTION", "Sejak produksi dimulai")] },
    { k: "sections", label: "Pasal", type: "list", item: "Pasal", min: 1, max: 30, of: [t("title", "Judul"), { ...a("text", "Isi", 3000), help: `Awali baris dengan "- " untuk membuat daftar. ${FEE_TABLE} diganti tabel biaya pembatalan.` }] }] },
  guide: { title: "Cara pesan lengkap", about: "Halaman /order-guide: alur dari budget sampai barang diterima", fields: [
    t("title", "Judul"), a("intro", "Pembuka", 600),
    { k: "steps", label: "Tahap", type: "list", item: "Tahap", min: 1, max: 15, of: [t("title", "Judul"), a("text", "Penjelasan", 600), a("you", "Yang Anda lakukan"), a("us", "Yang kami lakukan")] },
    { k: "faq", label: "Tanya jawab", type: "list", item: "Pertanyaan", min: 0, max: 20, of: [t("title", "Pertanyaan", 140), a("text", "Jawaban", 800)] }] },
  seo: { title: "Google & tab browser", about: "Judul dan ringkasan beranda di hasil pencarian", fields: [t("title", "Judul", 70), a("description", "Ringkasan", 170)] },
};

/** Isi bawaan; dipakai selama admin belum menerbitkan perubahan. */
export const DEFAULTS = {
  hero: {
    quote: "“Every gift from a friend is a wish for your happiness”", author: "Richard Bach", text: "Tentukan budget, lihat souvenir yang pasti bisa diproduksi, lalu beri nama Anda langsung di model 3D.", button: "Rancang paket ini", budget: 30_000_000, qty: 200,
    WEDDING: { label: "Pernikahan" }, CORPORATE: { label: "Korporat" }, UMKM: { label: "UMKM" },
  },
  layout: { blocks: BLOCKS.map(([id]) => ({ id, show: true })) },
  about: {
    title: "The Art of Dijiwa", text: "Bahan pilihan, desain yang presisi, dan sentuhan akhir oleh tangan.",
    image1: "/photos/tatakan.webp", image1_alt: "Tatakan kayu bergrafir dijiwa.merch di samping mangkuk keramik dan gelas",
    image2: "/photos/tote-pouch.webp", image2_alt: "Totebag, pouch kanvas, dan kotak hadiah dijiwa.merch di atas meja kayu",
    title2: "Diperiksa dulu, baru diproduksi.", text2: "Setiap desain diperiksa terhadap area cetak, ukuran huruf, dan kontras produk aslinya sebelum Anda membayar.",
    image3: "/photos/tote-tumbler.webp", image3_alt: "Totebag kanvas, tumbler, dan pouch dijiwa.merch dengan daun eukaliptus", button: "Lihat semua produk", href: "/catalog",
  },
  offerings: {
    title: "Pilihan utama kami", button: "Lihat paketnya", items: [
      { tab: "Hampers korporat", image: "/photos/hampers-korporat.webp", image_alt: "Kotak hampers berisi tumbler, buku catatan, dan totebag berlogo", href: "/segments/corporate", text: "Buku catatan linen, tumbler, dan hardbox dengan logo yang konsisten di setiap barang, lengkap dengan invoice." },
      { tab: "Hadiah pernikahan", image: "/photos/hadiah-pernikahan.webp", image_alt: "Kotak hadiah pernikahan berisi tumbler, buku catatan, lilin, dan tatakan kayu bernama pasangan", href: "/segments/wedding", text: "Keramik dan kotak hadiah dengan nama serta tanggal Anda, selaras dengan warna undangan." },
      { tab: "Souvenir tamu", image: "/photos/souvenir-tamu.webp", image_alt: "Set suvenir tamu biru navy: tumbler, buku catatan, pouch, dan hardbox", href: "/segments/wedding", text: "Barang kecil yang benar-benar dipakai tamu: tatakan kayu, pouch, dan gantungan kunci akrilik." },
      { tab: "UMKM & HORECA", image: "/photos/umkm-horeca.webp", image_alt: "Kemasan kopi, gelas, sabun, dan gantungan kunci kayu bermerek UMKM", href: "/segments/umkm", text: "Totebag, topi, dan kaos dengan kode QR ke akun Anda. Pesan ulang cukup satu klik." },
    ],
  },
  steps: {
    title: "Dari angka budget sampai paket di tangan tamu", items: [
      { title: "Sebutkan budget", text: "Kami hanya menampilkan paket yang muat di budget, jumlah, dan tanggal Anda." }, { title: "Rancang di Studio 3D", text: "Tulis nama, pilih warna dan motif. Harga ikut berubah saat itu juga." },
      { title: "Kunci proof, bayar DP", text: "Setelah ejaan disetujui dan DP 50% masuk, slot mesin Anda aman." }, { title: "Pantau sampai tiba", text: "Foto QC dan nomor resi muncul di halaman pesanan. Pelunasan setelah lolos QC." },
    ],
  },
  cta: { title: "Mulai dari budget Anda. Desain sendiri atau dibantu AI, jadilah souvenir yang ingin terus disimpan.", image: "/photos/banner.webp", button: "Mulai rancang", href: "/onboarding" },
  testimonials: { title: "Cerita dari pelanggan kami" },
  gallery: {
    title: "Inspirasi paket hadiah", text: "Geser untuk melihat isi tiap kotak, lalu rancang versi Anda sendiri.", button: "Rancang paket Anda", autoplay: true, items: [
      { image: "/photos/galeri-teko-hardbox.webp", image_alt: "Hardbox terbuka berisi teko keramik, empat cangkir, dan sumpit kayu", title: "Tea set dalam hardbox", text: "Teko dan cangkir keramik, sumpit kayu, dan serbet linen.", href: "/segments/wedding" },
      { image: "/photos/galeri-bridesmaid.webp", image_alt: "Jubah satin bersulam emas, cermin saku bunga, dan kotak krem berpita", title: "Untuk bridesmaid", text: "Jubah satin bersulam, cermin saku, dan pin enamel.", href: "/segments/wedding" },
      { image: "/photos/galeri-wellness.webp", image_alt: "Botol infuser bambu, kaleng teh marun, madu, dan pouch serut", title: "Wellness", text: "Botol infuser bambu, teh, madu, dan minyak esensial.", href: "/segments/corporate" },
      { image: "/photos/galeri-kipas.webp", image_alt: "Kipas lipat motif bunga dengan rumbai, pouch linen, dan kotak krem berpita", title: "Kipas dan pouch linen", text: "Kipas lipat motif bunga dengan rumbai, dalam kotak berpita.", href: "/segments/wedding" },
      { image: "/photos/galeri-lifestyle.webp", image_alt: "Sampul paspor marun, label koper hijau, dompet kartu, dan piring kecil keramik", title: "Lifestyle", text: "Sampul paspor, label koper, dompet kartu, dan piring kecil keramik.", href: "/segments/corporate" },
      { image: "/photos/galeri-gourmet.webp", image_alt: "Selai, kacang, garam, dan lada berlabel di samping kotak krem berpita", title: "Gourmet", text: "Selai, camilan, garam, dan lada dengan label nama Anda.", href: "/segments/umkm" },
      { image: "/photos/galeri-teko-alat-makan.webp", image_alt: "Teko keramik dengan empat cangkir dan alat makan dalam kotak kayu", title: "Tea set dan alat makan", text: "Teko, empat cangkir, dan alat makan dalam kotak kayu.", href: "/segments/wedding" },
      { image: "/photos/galeri-kipas-kraft.webp", image_alt: "Kipas lipat motif bunga, pouch linen, dan kotak kraft bertali rami", title: "Kipas dalam kraft box", text: "Kipas lipat dan pouch linen, dengan kotak kraft bertali rami.", href: "/segments/wedding" },
    ],
  },
  segments: {
    WEDDING: { headline: "Kenangan manis dari hari bahagia Anda", intro: "Souvenir dengan nama dan tanggal Anda, dikemas satu per satu sebagai ucapan terima kasih untuk setiap tamu.", title: "Souvenir pernikahan", points: [{ title: "Tanggal acara dikunci di awal", text: "Paket yang tidak bisa selesai tepat waktu tidak kami tawarkan." }, { title: "Ejaan disetujui Anda", text: "Nama dan tanggal diperiksa lagi di Final Proof sebelum pembayaran." }, { title: "Siap dibagikan", text: "Setiap paket dikemas satuan dengan kemasan yang Anda pilih." }] },
    CORPORATE: { headline: "Apresiasi yang membawa nama baik perusahaan", intro: "Hampers dan merchandise berlogo untuk klien, mitra, dan tim Anda, dengan harga dan jadwal yang jelas sejak awal.", title: "Hampers dan merchandise korporat", points: [{ title: "Logo konsisten", text: "Simpan logo, warna, dan huruf sekali di Brand Kit, pakai di semua barang." }, { title: "Harga bertingkat", text: "Harga per unit turun otomatis mulai 100, 300, dan 500 paket." }, { title: "Invoice per tahap", text: "Invoice DP dan pelunasan bisa diunduh, dan tautannya bisa diteruskan ke bagian keuangan." }] },
    UMKM: { headline: "Merek Anda, hadir di keseharian pelanggan", intro: "Merchandise dan kemasan bermerek yang mengikuti budget usaha. Lihat hasilnya di model 3D sebelum memesan.", title: "Merchandise UMKM dan HORECA", points: [{ title: "Mulai dari jumlah kecil", text: "Minimal pesan beberapa produk hanya 24 pcs." }, { title: "QR ke akun Anda", text: "Kode QR diperiksa ukurannya supaya tetap bisa dipindai." }, { title: "Pesan ulang satu klik", text: "Desain lama langsung menjadi pesanan baru." }] },
  },
  header: { links: [{ label: "Katalog", href: "/catalog" }, { label: "Pernikahan", href: "/segments/wedding" }, { label: "Korporat", href: "/segments/corporate" }, { label: "UMKM", href: "/segments/umkm" }], button: "Mulai pesan" },
  catalog: { title: "Temukan hadiah yang paling mewakili Anda", text: "Pilih satu produk untuk melihat paket yang memuatnya, sesuai budget Anda." },
  footer: { text: "Setiap bingkisan membawa cerita. Dari souvenir pernikahan, hampers korporat, hingga merchandise UMKM, kami mengerjakannya dengan sepenuh hati di workshop kami di Bandung, Jawa Barat.", email: "halo@dijiwa.web.id", copyright: "dijiwa.web.id", links: [] as { label: string; href: string }[] },
  documents: {
    name: "dijiwa.merch", address: "Bandung, Jawa Barat", email: "halo@dijiwa.web.id", phone: "", npwp: "", invoice_note: "Invoice ini dibuat otomatis oleh sistem dan tidak memerlukan tanda tangan. Bukan faktur pajak.",
    terms: [
      { title: "Acuan produksi", text: "Dokumen ini menjadi acuan produksi. Teks, tanggal, tautan QR, tata letak, ukuran, dan teknik dikerjakan sesuai yang tertulis di sini, termasuk bila ada salah ketik yang sudah disetujui." },
      { title: "Perubahan setelah persetujuan", text: "Desain tidak bisa diubah setelah proof dikunci. Perubahan dibuat sebagai pesanan baru dengan harga dan jadwal yang dihitung ulang." },
      { title: "Warna", text: "Warna di layar dan di kertas bisa berbeda dari hasil jadi. Bahan, tinta, dan mesin dapat membuat warna sedikit bergeser, juga antara satu barang dan barang lain." },
      { title: "Bahan dan posisi cetak", text: "Bahan alami seperti kayu, bambu, dan kulit punya serat dan nada yang berbeda-beda. Posisi cetak dapat bergeser sedikit karena proses pengerjaan." },
      { title: "Pratinjau 3D", text: "Gambar 3D adalah ilustrasi. Bentuk, tekstur, dan kilap barang asli bisa sedikit berbeda." },
      { title: "Pembayaran dan jadwal", text: "Slot mesin baru terkunci setelah DP 50% diterima. Pelunasan dilakukan setelah barang lolos QC dan sebelum barang dikirim." },
      { title: "Barang cacat atau tidak sesuai", text: "Segera laporkan barang yang cacat, kurang, atau tidak sesuai dokumen ini, disertai foto dan nomor pesanan. Kami akan memeriksa, lalu memperbaiki atau mengganti barang yang terbukti bermasalah." },
      { title: "Hak atas logo dan gambar", text: "Pelanggan memastikan berhak memakai nama, logo, foto, dan gambar yang diberikan untuk dicetak pada pesanan ini." },
    ],
  },
  legal: LEGAL,
  guide: GUIDE,
  seo: { title: "dijiwa.merch: souvenir custom sesuai budget", description: "Tentukan budget dan jumlah, lihat paket souvenir yang pasti bisa diproduksi, lalu rancang langsung di model 3D." },
};
export type Content = typeof DEFAULTS;
export type SectionId = keyof Content;
export const isSection = (v: string): v is SectionId => Object.hasOwn(DEFAULTS, v);

/** Pernyataan yang dicentang pelanggan saat mengonfirmasi penerimaan barang. */
export const RECEIPT = [
  { name: "received", text: "Barang sudah saya terima dan jumlahnya sesuai pesanan." },
  { name: "good", text: "Barang saya terima dalam keadaan baik dan sesuai Final Proof, menurut Syarat & Ketentuan. Cacat tersembunyi yang ketahuan kemudian tetap boleh saya laporkan." },
] as const;

/** Pernyataan yang dicentang pelanggan sebelum proof dikunci. */
export const STATEMENTS = [
  { name: "spelling", text: "Ejaan nama, tanggal, dan tautan sudah saya periksa dan benar." },
  { name: "color", text: "Saya paham warna fisik bisa sedikit berbeda dari layar karena bahan dan mesin." },
  { name: "terms", text: "Saya sudah membaca dan menyetujui ketentuan persetujuan proof serta Syarat & Ketentuan, termasuk biaya pembatalan." },
] as const;
