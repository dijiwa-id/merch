# dijiwa.merch

Platform souvenir custom: budget, desain di model 3D, Final Proof, pembayaran, lalu produksi.

## Menjalankan

```bash
npm install
cp .env.example .env      # isi OPS_PASSWORD
cp db/seed.example.json db/seed.json   # ganti dengan harga dan kapasitas Anda
npm run dev               # http://localhost:3000, ops di /ops
```

Tanpa `DATABASE_URL`, data disimpan di Postgres tertanam (`./data`). Isi variabel itu untuk memakai PostgreSQL. Penjelasan variabel lain ada di `.env.example`.

## Menguji

```bash
npm test                                   # tipe, harga, tata letak, preflight
ADMIN_PASSWORD=... OPS_PASSWORD=... node scripts/e2e.mjs      # siklus pesanan penuh terhadap `npm run dev`; membuat data uji
```

## Yang perlu diketahui

- Data diri pelanggan diisi di langkah pertama onboarding, diubah di `/account`, dan dilihat tim di `/ops/customers`. Nomor dan email belum diverifikasi.
- Pelanggan masuk di `/login` dengan email dan kata sandi. Lupa kata sandi: tim membuat tautan 24 jam di `/ops/customers`, lalu mengirimnya ke WhatsApp terdaftar.
- Harga, MOQ, dan kapasitas mesin di `db/seed.example.json` adalah **angka samaran**; `db/seed.json` tidak ikut ke repo. Seed hanya mengisi SKU baru. HPP, margin, buffer reject, dan MOQ diubah di `/ops/bom-pricing`; kapasitas mesin dan harga kemasan di `/ops/settings`.
- `ADMIN_PASSWORD` membuka semua halaman `/ops`. `OPS_PASSWORD` hanya antrean, preflight, dan QC, kecuali `ADMIN_PASSWORD` kosong.
- Gambar AI di Studio butuh `GEMINI_API_KEY`, `OPENAI_API_KEY`, atau `ANTHROPIC_API_KEY`. Harga paket kredit dan biaya per gambar ada di `src/lib/credits.ts` dan masih **angka contoh**.
- Webhook Midtrans: `POST /api/v1/webhooks/payment`.
- Model 3D dibuat oleh skrip di `scripts/3d`. Nama berkas `public/models/<kode>.glb` harus sama dengan kode SKU.
- Berkas cetak berupa PNG RGB 300 DPI dengan bleed. Konversi ke CMYK dilakukan di RIP mesin.
