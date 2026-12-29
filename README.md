# dijiwa.merch

Platform souvenir custom: budget, desain di model 3D, Final Proof, pembayaran, lalu produksi. Sumber kebutuhan: `BRD-TTD.md`.

## Menjalankan

```bash
npm install
cp .env.example .env      # isi OPS_PASSWORD
cp db/seed.example.json db/seed.json   # opsional: isi harga asli; tanpa berkas ini dipakai harga contoh. Tidak masuk git
npm run dev               # http://localhost:3000, ops di /ops
```

`npm run dev` lambat bila proyek berada di drive Windows (`/mnt/d`). Untuk mencoba aplikasi dengan kecepatan sebenarnya, pakai `npm run preview` (versi produksi, pembayaran simulasi).

Tanpa `DATABASE_URL`, data disimpan di Postgres tertanam (`./data`). Isi variabel itu untuk memakai PostgreSQL. Penjelasan variabel lain ada di `.env.example`.

## Memasang di VPS (demo)

Butuh VPS dengan Docker dan RAM minimal 2 GB, port 80 dan 443 terbuka, dan sebaiknya domain yang sudah mengarah ke alamat IP-nya.

```bash
git clone https://github.com/dijiwa-id/merch.git && cd merch
cp .env.example .env
nano .env                  # isi SITE_URL, OPS_PASSWORD, ADMIN_PASSWORD, POSTGRES_PASSWORD, dan PAYMENT_SIMULATE=1
docker compose up -d --build
docker compose ps          # app harus "healthy"
```

- `SITE_URL=https://merch.dijiwa.web.id` mendapat sertifikat HTTPS otomatis. `SITE_URL=http://ALAMAT-IP` bisa untuk percobaan singkat, tetapi kata sandi terkirim tanpa enkripsi.
- `POSTGRES_PASSWORD` hanya huruf dan angka (dipakai di dalam alamat database), misalnya dari `openssl rand -hex 24`.
- Harga asli: salin `db/seed.json` dari komputer Anda ke folder `db/` di VPS **sebelum** perintah `up` pertama. Setelah produk terisi, harga hanya berubah lewat `/ops/inventory`.
- `PAYMENT_SIMULATE=1` membuat siapa pun bisa menandai tagihan lunas. Hanya untuk demo.
- Memperbarui: `git pull && docker compose up -d --build`. Tabel database menyesuaikan sendiri.
- Sesudah masuk dengan `ADMIN_PASSWORD`, buat akun tiap anggota di `/ops/team` lalu kirim tautan undangannya (berlaku 24 jam, sekali pakai). `OPS_PASSWORD` adalah kata sandi bersama tim produksi dan bisa dimatikan di halaman yang sama. Pakai minimal 12 karakter untuk keduanya.
- Cadangan: `docker compose exec db pg_dump -U dijiwa dijiwa > cadangan.sql`, ditambah volume `files` (unggahan dan kunci enkripsi).
- Catatan galat: `docker compose logs -f app`.

## Simulasi VPS di komputer sendiri

Butuh Docker Desktop yang menyala. Susunannya sama dengan VPS (Caddy, aplikasi, PostgreSQL), dibatasi setara 2 vCPU dan RAM 2 GB, dengan data dan kata sandi terpisah (`compose.local.env`).

```bash
npm run sim         # bangun dan nyalakan di http://localhost:8090
OPS_PASSWORD=ops-simulasi-lokal ADMIN_PASSWORD=admin-simulasi-lokal node scripts/e2e.mjs http://localhost:8090
docker stats        # pemakaian CPU dan memori
npm run sim:stop    # matikan dan hapus data simulasinya
```

## Menguji

```bash
npm test                                   # tipe, harga, tata letak, preflight, pembayaran (TEST_DATABASE_URL=... untuk PostgreSQL)
ADMIN_PASSWORD=... OPS_PASSWORD=... node scripts/e2e.mjs      # siklus pesanan penuh terhadap `npm run dev`; membuat data uji
ADMIN_PASSWORD=... node scripts/pages.mjs                     # buka semua halaman di browser, lebar dan HP: galat, tautan mati, gambar rusak
node scripts/proof.mjs http://localhost:3000                     # piksel desain semua produk: teks, motif, dan inisial tidak terpotong atau bertumpuk
```

## Yang perlu diketahui

- Data diri pelanggan diisi di langkah pertama onboarding, diubah di `/account`, dan dilihat tim di `/ops/customers`. Nomor dan email belum diverifikasi.
- Stok baru dihitung setelah dilacak di `/ops/inventory`. Stok berkurang saat DP masuk, termasuk cadangan reject, dan pesanan yang melebihi stok ditolak. Stok bisa minus kalau dua pesanan membayar bersamaan; kekurangannya muncul di `/ops/overview/operations`. Stok dan tanggal tiba diperiksa lagi sebelum tagihan DP dibuat.
- Unggahan yang tidak dipakai pesanan, brand kit, produk, atau konten mana pun dihapus otomatis setelah 7 hari.
- Konten beranda, menu, kaki halaman, dan halaman segmen diubah di `/ops/content`: simpan draf, lihat pratinjau, lalu terbitkan. Isi bawaannya ada di `src/lib/content.ts`. Foto galeri coverflow ada di `/ops/content/gallery`.
- Syarat & Ketentuan (`/terms`) dan cara pesan (`/order-guide`) diubah di `/ops/content/legal` dan `/ops/content/guide`; isi bawaannya di `src/lib/legal.ts`. Isi ketentuan dan biaya pembatalan disalin ke pesanan saat proof dikunci dan bisa dibuka di `/orders/<id>/terms`. Akun baru mencatat versi yang disetujui di `users.terms_version`.
- Pesanan dibatalkan di `/ops/orders/<id>` oleh peran yang boleh mencatat transaksi keuangan, sejak proof dikunci sampai sebelum dikirim. Biayanya dibatasi ketentuan yang disetujui pelanggan. Uangnya ditransfer sendiri (atau lewat Midtrans), lalu ditandai di `/ops/overview/finance`. Stok kembali otomatis hanya kalau pesanan belum masuk produksi.
- Kunci Midtrans, Gemini, OpenAI, Claude, dan n8n diatur di `/ops/services` dan mendahului isi `.env`. Kunci baru dites ke penyedianya sebelum disimpan, lalu dienkripsi dengan `SETTINGS_KEY` atau `DATA_DIR/settings.key`; cadangkan berkas itu bersama database. Mengganti mode Midtrans membatalkan tagihan yang belum dibayar.
- Dokumen PDF: Final Proof di `/orders/<id>/proof`, invoice di `/invoice/<id>`. Identitas usaha dan ketentuan persetujuan diubah di `/ops/content/documents`; ketentuan yang disetujui disalin ke pesanan saat proof dikunci, jadi dokumen lama tidak ikut berubah.
- Testimoni: pelanggan menulis di halaman pesanan yang sudah selesai, admin menampilkannya di `/ops/testimonials`, lalu 3 yang terbaru muncul di bawah beranda. Tiga data contoh dari `db/seed.json` berlabel "Contoh" dan tergeser oleh testimoni asli.
- Pelanggan mendaftar di `/signup` atau di langkah pertama onboarding, lalu masuk di `/login` dengan email dan kata sandi. Lupa kata sandi: tim membuat tautan 24 jam di `/ops/customers`, lalu mengirimnya ke WhatsApp terdaftar.
- Harga, MOQ, dan kapasitas mesin di `db/seed.json` adalah **angka contoh**. Seed hanya mengisi SKU baru. Spesifikasi, vendor, harga dasar, harga publish, margin, MOQ, dan stok produk diubah di `/ops/inventory`; kapasitas mesin dan harga kemasan di `/ops/settings`.
- Satu browser hanya punya satu peran. Masuk ke `/ops` mengakhiri sesi pelanggan di browser itu, dan sebaliknya; untuk mencoba keduanya bersamaan, pakai jendela penyamaran.
- Hak akses mengikuti peran di `/ops/team`: CEO (semua), Finance, Operasional, dan Produksi, atau peran buatan sendiri. `ADMIN_PASSWORD` selalu masuk sebagai CEO; `OPS_PASSWORD` masuk sebagai Produksi, kecuali `ADMIN_PASSWORD` kosong.
- Masuk dengan Google: isi Client ID dan secret di `/ops/services`, lalu daftarkan Redirect URI yang tampil di kartunya. Selama aktif, akun baru hanya bisa dibuat lewat Google.
- Chatbot halaman utama: buat alur Chat Trigger, AI Agent, dan memori di n8n (Response Mode: When Last Node Finishes), aktifkan, lalu tempel Production URL-nya di `/ops/services`.
- Alamat lengkap dan titik Google Maps wajib diisi klien sebelum Final Proof bisa dikunci.
- Tugas standar di `/ops/board` dibuat otomatis saat DP lunas dan ikut maju bersama status pesanan.
- Produk yang dihapus di `/ops/inventory` bisa dipulihkan; stoknya harus nol dan tidak dipakai pesanan berjalan.
- Gambar AI di Studio butuh `GEMINI_API_KEY`, `OPENAI_API_KEY`, atau `ANTHROPIC_API_KEY`. Harga paket kredit dan biaya per gambar ada di `src/lib/credits.ts` dan masih **angka contoh**.
- **Pembukuan** (`/ops/finance`) berpasangan dan terisi sendiri dari pembayaran, stok, dan pesanan; pembelian, biaya, dan modal dicatat admin. DP adalah kewajiban; penjualan diakui saat barang dikirim. HPP memakai biaya standar yang dibekukan saat proof dikunci, lalu disesuaikan ke nota vendor saat biaya pesanan ditutup. Persediaan memakai rata-rata bergerak. Jurnal tidak pernah diubah; pembatalan membuat jurnal balik. Pada pesanan batal, PPN uang mukanya dibalik penuh dan biaya pembatalan dicatat sebagai pendapatan tanpa PPN; minta akuntan memastikan perlakuan ini. Belum ada tutup buku.
- **Pajak** diatur di `/ops/settings/tax` dan mati sampai admin mengaktifkannya. Harga di inventory sebelum PPN; pelanggan selalu melihat harga termasuk PPN. PPN dibekukan saat proof dikunci dan dibagi ke DP dan pelunasan. Rekap per masa pajak ada di `/ops/finance/pajak`. Faktur pajak, setoran, dan SPT tetap dibuat di Coretax. Minta akuntan memeriksa pengaturannya sebelum dipakai.
- Tim yang membuka tautan pesanan pelanggan dialihkan ke `/ops/orders/<id>` dan tidak bisa membayar tagihan pelanggan.
- Webhook Midtrans: `POST /api/v1/webhooks/payment`. Kalau notifikasi terlambat atau hilang, status juga ditanyakan ke Midtrans setiap kali halaman pesanan dibuka. Uang yang masuk dobel muncul di `/ops/overview/finance`.
- Model 3D dibuat oleh skrip di `scripts/3d`. Nama berkas `public/models/<kode>.glb` harus sama dengan kode SKU. Admin bisa menggantinya dengan mengunggah GLB di `/ops/inventory`: satu bidang harus memakai material `print` dengan UV 0-1, dan material berawalan `base` mengikuti warna pilihan pelanggan.
- Paket di hero (pernikahan, korporat, UMKM) diatur di `src/lib/packages.ts`: kode produk, kemasan, dan letaknya di kotak. Harga dan stok selalu dari katalog; produk yang nonaktif, kurang stok, atau di bawah minimal pesan otomatis hilang dari kotak. Kotaknya dibuat `scripts/3d/packs.py`, gambar cadangannya `scripts/3d/pack-shots.mjs`.
- Berkas cetak berupa PNG RGB 300 DPI dengan bleed. Konversi ke CMYK dilakukan di RIP mesin.
