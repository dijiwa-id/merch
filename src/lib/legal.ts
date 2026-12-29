import type { Status } from "./types.ts";

/** Penanda di isi pasal yang diganti tabel biaya pembatalan. */
export const FEE_TABLE = "[tabel pembatalan]";
export type Fees = { DP_PAID: number; PREFLIGHT: number; PRODUCTION: number };
export type Legal = { title: string; intro: string; effective: string; fees: Fees; sections: { title: string; text: string }[] };

/** Biaya pembatalan oleh pelanggan. Null kalau belum ada pembayaran (bebas biaya) atau barang sudah dikirim (jalurnya klaim). */
export function cancelCost(fees: Fees, status: Status, total: number, paid: number) {
  const stage = status === "QC_APPROVED" || status === "FINAL_PAID" ? "PRODUCTION" : status;
  if (!paid || (stage !== "DP_PAID" && stage !== "PREFLIGHT" && stage !== "PRODUCTION")) return null;
  const percent = fees[stage], fee = Math.min(paid, Math.floor((total * percent) / 100));
  return { percent, fee, refund: paid - fee };
}

export const LEGAL: Legal = {
  title: "Syarat & Ketentuan", effective: "29 Desember 2026",
  intro: "Ketentuan ini mengatur pemesanan souvenir dan merchandise custom di dijiwa.merch. Kami menulisnya supaya kedua pihak tahu hak, kewajiban, dan biayanya sejak awal.",
  fees: { DP_PAID: 10, PREFLIGHT: 25, PRODUCTION: 50 },
  sections: [
    { title: "Para pihak dan persetujuan", text: `Dalam ketentuan ini, "kami" adalah pengelola dijiwa.merch yang identitas dan kontaknya tercantum di akhir halaman. "Anda" adalah orang atau badan usaha yang memesan.
Perjanjian terbentuk saat Anda mencentang persetujuan dan mengunci Final Proof. Kewajiban kami untuk memproduksi dimulai setelah DP diterima.
Centang persetujuan kami catat bersama nama akun, waktu, dan versi ketentuan. Catatan itu menjadi tanda tangan elektronik Anda dan bukti kesepakatan bagi kedua pihak.
Dengan memesan, Anda menyatakan:
- berusia minimal 18 tahun atau sudah menikah, atau memesan dengan izin orang tua atau wali;
- berwenang mewakili perusahaan, bila memesan atas nama perusahaan;
- memberi nama, kontak, dan alamat yang benar.` },
    { title: "Produk, harga, dan minimal pesan", text: `Harga, minimal pesan, dan tanggal paling cepat dihitung dari pilihan produk, teknik, ukuran, kemasan, dan jumlah Anda. Selama desain belum dikunci, semuanya bisa berubah mengikuti pilihan Anda, stok, dan antrean mesin.
Total harga tidak berubah lagi setelah Final Proof dikunci, kecuali Anda dan kami sepakat mengubah isi pesanan.
Bila ongkos kirim atau pajak belum termasuk dalam total itu, kami memberi tahu besarnya sebelum Anda membayar DP. Tidak ada biaya tambahan yang ditagih tanpa persetujuan Anda.` },
    { title: "Desain dan Final Proof", text: `Final Proof adalah acuan produksi. Isinya teks, tata letak, warna, teknik, ukuran, jumlah, dan tanggal.
- Anda memeriksa ejaan nama, tanggal, tautan QR, dan logo sebelum mengunci.
- Kami memproduksi sesuai Final Proof dan memberi tahu bila menemukan masalah teknis pada file.
- Setelah dikunci, desain tidak bisa diubah lewat platform. Bila ada yang keliru, segera hubungi kami. Selama produksi belum dimulai, kami bantu memperbaikinya dan hanya menagih biaya nyata yang timbul, setelah Anda setuju.
Gambar 3D adalah ilustrasi. Warna layar, serat kayu, tekstur kulit, dan posisi cetak bisa sedikit berbeda dari barang jadi. Perbedaan wajar ini bukan cacat, tetapi barang yang jelas menyimpang dari Final Proof tetap menjadi tanggung jawab kami.` },
    { title: "Pembayaran", text: `Pembayaran dibagi dua:
- DP 50% setelah Final Proof dikunci. Slot mesin dan jadwal Anda aman setelah DP diterima.
- Pelunasan setelah barang lolos pemeriksaan mutu (QC). Foto QC tampil di halaman pesanan, dan barang dikirim setelah lunas.
Pembayaran diproses lewat Midtrans. Tautan bayar berlaku sekitar 22 jam. Setelah itu Anda bisa membuat tautan baru dari halaman pesanan. Bayar hanya lewat halaman pesanan di situs ini.
Tautan DP tidak bisa dibuat lagi bila stok habis atau tanggal semula sudah tidak bisa dikejar. Pakai Pesan ulang di halaman pesanan untuk memilih tanggal baru.
Bila DP dari tautan yang sudah terbuka masuk terlambat sehingga tanggal semula tidak bisa dikejar, kami segera memberi tahu. Anda boleh memilih tanggal baru, atau membatalkan dan menerima DP kembali penuh.
Pelunasan diharapkan paling lambat 14 hari kalender setelah barang lolos QC. Barang yang belum dilunasi kami simpan tanpa biaya sampai 30 hari. Setelah itu kami mengirim pengingat terakhir. Bila tidak ada jawaban dalam 7 hari, pesanan diperlakukan sebagai pembatalan pada tahap produksi.
Pembayaran ganda untuk tagihan yang sama kami kembalikan penuh.` },
    { title: "Pembatalan oleh Anda", text: `Anda boleh membatalkan sebelum barang dikirim. Biayanya mengikuti tahap pengerjaan, dihitung dari total pesanan:
[tabel pembatalan]
Biaya ini mengganti bahan, waktu mesin, dan tenaga yang sudah dipakai untuk barang yang tidak bisa dijual ke orang lain. Persentase di tabel adalah batas paling tinggi:
- Anda boleh meminta rincian biayanya. Bila biaya nyata kami lebih kecil, selisihnya kami kembalikan.
- Biaya pembatalan tidak pernah melebihi DP, jadi tidak ada tagihan tambahan karena membatalkan.
Kirim permintaan ke email kami dengan nomor pesanan. Tahap yang dipakai adalah tahap saat permintaan kami terima. Pekerjaan dihentikan setelah itu.` },
    { title: "Pembatalan oleh kami", text: `Kami bisa membatalkan bila bahan tidak tersedia, mesin rusak berkepanjangan, atau desain melanggar pasal Hak atas desain dan isi terlarang.
Bila penyebabnya dari pihak kami, seluruh uang Anda kembali tanpa potongan. Kami juga boleh menawarkan produk atau tanggal pengganti, dan Anda bebas menolaknya.
Bila penyebabnya desain yang melanggar, tabel pembatalan pada pasal sebelumnya berlaku.` },
    { title: "Pengembalian uang", text: `Pengembalian dikirim paling lambat 7 hari kerja setelah jumlahnya jelas dan data rekening Anda kami terima. Uang dikirim ke metode bayar semula atau ke rekening atas nama pemesan.
Biaya transfer kami tanggung bila pembatalan berasal dari pihak kami. Lama uang masuk ke rekening juga bergantung pada bank Anda.` },
    { title: "Jadwal, pengiriman, dan risiko barang", text: `Kami menargetkan barang tiba paling lambat pada tanggal di Final Proof, selama DP dibayar tepat waktu dan pelunasan tidak tertunda. Nomor resi tampil di halaman pesanan.
Bila kami melihat risiko terlambat, kami memberi tahu secepatnya. Bila keterlambatan berasal dari pihak kami, Anda boleh memilih:
- menerima barang yang sudah siap lebih dulu;
- menyetujui tanggal baru;
- membatalkan bagian yang terlambat dan menerima uangnya kembali penuh, tanpa biaya pembatalan.
Kerusakan atau kehilangan sampai barang Anda terima menjadi tanggung jawab kami. Biaya kirim ulang karena alamat yang Anda berikan keliru menjadi tanggung jawab Anda.` },
    { title: "Barang cacat, kurang, atau tidak sesuai", text: `Laporkan paling lambat 7 hari kalender setelah barang diterima. Sertakan nomor pesanan, foto, dan jumlah yang bermasalah. Video saat membuka paket membantu pemeriksaan, tetapi tidak wajib. Cacat tersembunyi yang baru ketahuan kemudian tetap boleh dilaporkan.
Bila barang diterima dengan baik, Anda mengonfirmasinya di halaman pesanan dengan foto. Konfirmasi itu menjadi bukti penerimaan dan tidak menghapus hak melapor dalam pasal ini.
Kami menanggapi dalam 2 hari kerja. Bila terbukti barang cacat, kurang, rusak saat dikirim, atau tidak sesuai Final Proof, Anda boleh memilih perbaikan, penggantian, atau pengembalian uang untuk barang itu. Ongkos kirim bolak-baliknya kami tanggung.
Klaim tidak berlaku untuk:
- ejaan, tanggal, atau tautan yang sama dengan Final Proof yang Anda setujui;
- perbedaan warna dan serat yang wajar pada bahan alami;
- kerusakan karena pemakaian atau penyimpanan setelah barang diterima.` },
    { title: "Hak atas desain dan isi terlarang", text: `Logo, foto, nama, dan teks yang Anda unggah tetap milik Anda. Anda memberi kami izin memakainya hanya untuk mengerjakan pesanan, menyimpan arsipnya, dan melayani pesan ulang. Kami meminta izin lebih dulu sebelum memakainya untuk promosi. Testimoni hanya tampil bila Anda menyetujuinya, dan kami turunkan bila Anda memintanya.
Anda memastikan punya hak atas materi itu dan menanggung klaim pihak lain yang timbul karenanya. Motif, model 3D, dan perangkat di platform tetap milik kami atau pemberi lisensinya. Anda bebas memakai barang jadinya.
Kami menolak desain yang melanggar hukum, meniru merek tanpa izin, menipu, atau memuat kebencian dan pornografi.` },
    { title: "Fitur AI dan kredit", text: `Gambar dan saran AI dibuat otomatis, bisa keliru, dan bisa mirip dengan hasil milik orang lain. Periksa hasilnya sebelum dikunci, terutama bila akan dipakai sebagai merek.
Kredit dipakai setiap kali fitur AI dijalankan. Bila pembuatan gambar gagal, kredit kembali otomatis. Kredit tidak punya masa berlaku dan tidak bisa dipindahkan ke akun lain.
Paket kredit yang belum terpakai sama sekali bisa dikembalikan uangnya dalam 7 hari setelah pembelian.` },
    { title: "Akun dan tautan pesanan", text: `Jaga kerahasiaan kata sandi Anda dan beri tahu kami bila akun dipakai orang lain.
Halaman pesanan yang sudah dikunci bisa dilihat siapa pun yang memegang tautannya, supaya mudah dibagikan ke keluarga atau tim. Bagikan hanya kepada orang yang Anda percaya.` },
    { title: "Data pribadi", text: `Kami mengumpulkan nama, nomor WhatsApp, email, alamat, nama usaha, isi desain, serta riwayat pesanan dan pembayaran. Data dipakai untuk mengerjakan pesanan, menagih, mengirim barang, memberi kabar, dan memenuhi kewajiban hukum. Kami tidak menjual data Anda.
Data hanya dibagikan seperlunya kepada:
- Midtrans untuk pembayaran, dan kurir untuk pengiriman;
- Google untuk masuk ke akun dan menampilkan titik pengiriman di peta;
- layanan pengirim pesan untuk kabar status pesanan;
- penyedia AI bila Anda memakai fitur AI, yaitu teks dan instruksi yang Anda masukkan. Pemrosesannya bisa berlangsung di luar Indonesia.
Anda berhak meminta salinan, memperbaiki, membatasi, atau menghapus data, serta menarik persetujuan. Kirim permintaan ke email kami, dan kami tanggapi paling lambat 3 x 24 jam. Data transaksi tetap disimpan selama diwajibkan hukum.
Bila terjadi kebocoran yang menyangkut data Anda, kami memberi tahu Anda secara tertulis paling lambat 3 x 24 jam.` },
    { title: "Tanggung jawab dan keadaan kahar", text: `Masing-masing pihak bertanggung jawab atas kerugian yang timbul karena kelalaiannya sendiri. Tidak ada bagian dari ketentuan ini yang mengurangi hak Anda menurut undang-undang.
Bencana alam, kebakaran, kerusuhan, wabah, pemadaman listrik luas, atau larangan pemerintah dapat menunda pekerjaan di luar kendali kedua pihak. Pihak yang terkena memberi tahu secepatnya. Anda boleh memilih tanggal baru, atau membatalkan dan menerima kembali uang untuk bagian yang belum dikerjakan.` },
    { title: "Perubahan ketentuan", text: `Kami bisa memperbarui ketentuan ini. Perubahan hanya berlaku untuk pesanan yang dikunci sesudahnya.
Pesanan Anda tetap mengikuti versi yang Anda setujui. Salinannya tersimpan di halaman pesanan dan bisa diunduh kapan saja.` },
    { title: "Pengaduan, hukum, dan penyelesaian sengketa", text: `Sampaikan keluhan ke email kami. Kami menanggapi dalam 2 hari kerja dan berusaha menyelesaikannya secara musyawarah paling lama 14 hari kerja.
Ketentuan ini tunduk pada hukum Republik Indonesia, termasuk Undang-Undang Nomor 8 Tahun 1999 tentang Perlindungan Konsumen, Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi, dan Peraturan Pemerintah Nomor 80 Tahun 2019 tentang Perdagangan Melalui Sistem Elektronik, beserta perubahannya.
Bila musyawarah tidak berhasil, konsumen dapat membawa sengketa ke Badan Penyelesaian Sengketa Konsumen (BPSK) atau pengadilan di tempat kedudukan konsumen.
Anda juga dapat mengadu ke Direktorat Jenderal Perlindungan Konsumen dan Tertib Niaga, Kementerian Perdagangan, lewat WhatsApp 0853-1111-1010 atau simpktn.kemendag.go.id.` },
  ],
};

export const GUIDE = {
  title: "Cara pesan di dijiwa.merch", intro: "Dari menyebut budget sampai barang di tangan Anda. Setiap tahap menjelaskan apa yang Anda lakukan dan apa yang kami kerjakan.",
  steps: [
    { title: "Sebutkan kebutuhan", text: "Pilih jenis acara, budget, jumlah penerima, dan tanggal barang harus tiba. Paket yang tidak muat di budget atau tanggal Anda tidak ditawarkan.", you: "Isi budget, jumlah, tanggal, dan data diri. Akun dibuat sekali saja.", us: "Menghitung harga, stok, minimal pesan, dan antrean mesin saat itu juga." },
    { title: "Rancang di Studio 3D", text: "Tulis nama, pilih warna dan motif, atau unggah logo. Harga dan pemeriksaan desain ikut berubah saat Anda mengedit.", you: "Rancang setiap produk sampai cocok. Belum ada biaya di tahap ini.", us: "Memeriksa ukuran huruf, kontras, dan area cetak secara otomatis." },
    { title: "Periksa dan kunci Final Proof", text: "Final Proof menjadi acuan produksi. Setelah dikunci, desain dan harga tidak berubah lagi.", you: "Periksa ejaan, tanggal, tautan QR, dan alamat. Baca Syarat & Ketentuan, lalu setujui.", us: "Menyimpan Final Proof dan ketentuan yang Anda setujui. Keduanya bisa diunduh sebagai PDF." },
    { title: "Bayar DP 50%", text: "Slot mesin dan jadwal Anda aman setelah DP diterima. Tautan bayar berlaku sekitar 22 jam dan bisa dibuat ulang.", you: "Bayar lewat halaman pesanan. Metodenya mengikuti pilihan di halaman Midtrans.", us: "Mengunci slot mesin dan menerbitkan invoice DP." },
    { title: "Pemeriksaan file", text: "Tim memeriksa file sekali lagi sebelum bahan dipotong atau dicetak.", you: "Tidak perlu melakukan apa-apa, kecuali kami menghubungi Anda.", us: "Memeriksa file cetak dan menyiapkan bahan." },
    { title: "Produksi dan QC", text: "Barang dikerjakan sesuai Final Proof, lalu diperiksa sebelum dikemas.", you: "Pantau statusnya di halaman pesanan.", us: "Memproduksi, memeriksa mutu, dan mengunggah foto QC." },
    { title: "Pelunasan", text: "Sisa 50% ditagih setelah barang lolos QC, jadi Anda melihat foto barang jadi sebelum melunasi.", you: "Lihat foto QC, lalu lunasi paling lambat 14 hari kalender.", us: "Menerbitkan invoice pelunasan dan menyiapkan pengiriman." },
    { title: "Pengiriman dan terima barang", text: "Nomor resi muncul di halaman pesanan. Setelah barang tiba, Anda mengonfirmasi penerimaannya dengan foto. Setelah selesai, Anda bisa memberi testimoni atau memesan ulang dengan desain yang sama.", you: "Periksa jumlah dan kondisi barang, lalu konfirmasi dengan foto. Laporkan masalah paling lambat 7 hari kalender setelah diterima.", us: "Mengirim barang, dan memperbaiki, mengganti, atau mengembalikan uang bila ada yang terbukti bermasalah." },
  ],
  faq: [
    { title: "Apakah desain bisa diubah setelah dikunci?", text: "Tidak lewat platform. Bila ada yang keliru, segera hubungi kami. Selama produksi belum dimulai, kami bantu memperbaikinya dan hanya menagih biaya nyata yang timbul, setelah Anda setuju." },
    { title: "Bagaimana kalau saya membatalkan?", text: "Sebelum DP dibayar, tidak ada biaya. Sesudahnya, biaya mengikuti tahap pengerjaan dan tidak pernah melebihi DP. Persentasenya ada di Syarat & Ketentuan, dan jumlah rupiahnya tampil di halaman pesanan Anda." },
    { title: "Bagaimana kalau barang terlambat karena dijiwa.merch?", text: "Anda boleh menerima barang yang sudah siap, menyetujui tanggal baru, atau membatalkan bagian yang terlambat dengan uang kembali penuh." },
    { title: "Apakah saya bisa memesan lagi dengan desain yang sama?", text: "Bisa. Buka pesanan lama, lalu tekan Pesan ulang. Harga dan jadwalnya dihitung ulang mengikuti katalog saat itu." },
  ],
};
