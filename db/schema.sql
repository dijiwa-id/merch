CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  credits INT NOT NULL DEFAULT 5 CHECK (credits >= 0),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS files (
  id UUID PRIMARY KEY,
  mime VARCHAR(40) NOT NULL,
  width INT NOT NULL,
  height INT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS machines (
  technique VARCHAR(40) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  daily_capacity INT NOT NULL CHECK (daily_capacity > 0)
);

CREATE TABLE IF NOT EXISTS packagings (
  code VARCHAR(32) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  hpp NUMERIC(12,2) NOT NULL CHECK (hpp >= 0)
);

CREATE TABLE IF NOT EXISTS skus (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(32) UNIQUE NOT NULL,          -- juga nama berkas model 3D
  name VARCHAR(120) NOT NULL,
  category VARCHAR(60) NOT NULL,
  description TEXT NOT NULL,
  techniques JSONB NOT NULL,                 -- [{code, hpp, setup_fee}]; pertama = bawaan
  sizes JSONB NOT NULL,                      -- [{label, hpp}]; pertama = bawaan
  segments JSONB NOT NULL,                   -- {WEDDING, CORPORATE, UMKM}: kecocokan 0-3
  surface VARCHAR(7),                        -- warna tetap area cetak; NULL = mengikuti warna produk
  tintable BOOLEAN NOT NULL,                 -- warna produk bisa dipilih pelanggan
  moq INT NOT NULL CHECK (moq > 0),
  base_hpp NUMERIC(12,2) NOT NULL CHECK (base_hpp >= 0),
  margin_pct NUMERIC(5,2) NOT NULL DEFAULT 40 CHECK (margin_pct >= 30 AND margin_pct < 90),
  reject_buffer_pct NUMERIC(5,2) NOT NULL DEFAULT 3 CHECK (reject_buffer_pct BETWEEN 0 AND 20),
  print_area_spec JSONB NOT NULL,            -- {width_mm, height_mm, bleed_mm, min_dpi}
  lead_time_days INT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE SEQUENCE IF NOT EXISTS order_seq;

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY,
  order_number VARCHAR(32) UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id),
  segment VARCHAR(20) NOT NULL,
  target_date DATE NOT NULL,
  total_budget NUMERIC(14,2) NOT NULL,
  total_price NUMERIC(14,2) NOT NULL,
  qty INT NOT NULL,
  packaging VARCHAR(32) NOT NULL REFERENCES packagings(code),
  status VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
  rev INT NOT NULL DEFAULT 0,                -- naik tiap edit; mencegah proof basi terkunci
  contact_name VARCHAR(120),
  contact_phone VARCHAR(20),
  shipping_address TEXT,
  tracking_number VARCHAR(80),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS orders_user ON orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_status ON orders(status, target_date);

CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES orders(id),
  position INT NOT NULL,
  sku_id UUID NOT NULL REFERENCES skus(id),
  technique VARCHAR(40) NOT NULL REFERENCES machines(technique),
  size VARCHAR(40) NOT NULL,
  design JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS order_items_sku ON order_items(sku_id);

CREATE TABLE IF NOT EXISTS design_proofs (
  id UUID PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES orders(id),
  item_id UUID NOT NULL REFERENCES order_items(id),
  version INT NOT NULL DEFAULT 1,
  prompt_context JSONB NOT NULL,             -- salinan beku item + desain saat dikunci
  mockup_url TEXT NOT NULL,
  print_file_url TEXT NOT NULL,
  qa_score INT NOT NULL,
  qa_flags JSONB NOT NULL,
  spelling_approved BOOLEAN NOT NULL,
  is_locked BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (item_id, version)
);

CREATE INDEX IF NOT EXISTS design_proofs_order ON design_proofs(order_id);

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES orders(id),
  kind VARCHAR(10) NOT NULL,                 -- DP | FINAL
  gateway_id VARCHAR(50) UNIQUE NOT NULL,
  amount NUMERIC(14,2) NOT NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'PENDING', -- PENDING | PAID | EXPIRED | EXTRA (uang masuk dobel, harus dikembalikan) | REFUNDED
  redirect_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  paid_at TIMESTAMPTZ
);
DROP INDEX IF EXISTS payments_open;
CREATE UNIQUE INDEX IF NOT EXISTS payments_active ON payments(order_id, kind) WHERE status IN ('PENDING','PAID');

CREATE TABLE IF NOT EXISTS order_events (
  id BIGSERIAL PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES orders(id),
  status VARCHAR(32) NOT NULL,
  note TEXT,
  file_id UUID REFERENCES files(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS order_events_order ON order_events(order_id, id);

CREATE TABLE IF NOT EXISTS brand_kits (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  name VARCHAR(60) NOT NULL,
  logo_id UUID REFERENCES files(id),
  ink VARCHAR(7) NOT NULL,
  accent VARCHAR(7) NOT NULL,
  font VARCHAR(10) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS brand_kits_user ON brand_kits(user_id);

-- Pembelian kredit AI memakai tabel payments yang sama: kind CREDIT, tanpa pesanan.
ALTER TABLE payments ALTER COLUMN order_id DROP NOT NULL;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS credits INT;
CREATE INDEX IF NOT EXISTS payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS payments_order ON payments(order_id);

CREATE TABLE IF NOT EXISTS ai_images (
  file_id UUID PRIMARY KEY REFERENCES files(id),
  user_id UUID NOT NULL REFERENCES users(id),
  model VARCHAR(20) NOT NULL,
  prompt VARCHAR(300) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE ai_images ADD COLUMN IF NOT EXISTS technique VARCHAR(20);
CREATE INDEX IF NOT EXISTS ai_images_user ON ai_images(user_id, created_at DESC);

-- Data diri pelanggan; consent_at = waktu pelanggan menyetujui pemakaian datanya.
ALTER TABLE users ADD COLUMN IF NOT EXISTS name VARCHAR(120);
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(254);
ALTER TABLE users ADD COLUMN IF NOT EXISTS company VARCHAR(120);
ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS consent_at TIMESTAMPTZ;
-- Versi Syarat & Ketentuan yang disetujui saat mendaftar; kosong untuk akun lama.
ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_version VARCHAR(10);
-- Salinan saat proof dikunci, supaya invoice lama tidak ikut berubah ketika profil diedit.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS contact_email VARCHAR(254);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS contact_company VARCHAR(120);

-- Akun pelanggan. Tanpa password_hash = tamu, dikenali dari UUID di cookie; sesudah mendaftar hanya token sesi yang berlaku.
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS users_email ON users(email) WHERE password_hash IS NOT NULL;
-- ID tetap akun Google. Pada tamu berarti menunggu data diri; pada akun berarti emailnya sudah dibuktikan lewat Google.
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub VARCHAR(255);
CREATE UNIQUE INDEX IF NOT EXISTS users_google ON users(google_sub);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64) PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

-- Testimoni pelanggan. order_id kosong = contoh dari seed, selalu diberi label "Contoh" di halaman.
CREATE TABLE IF NOT EXISTS testimonials (
  id UUID PRIMARY KEY,
  order_id UUID UNIQUE REFERENCES orders(id),
  sku_code VARCHAR(32) NOT NULL,
  name VARCHAR(80) NOT NULL,
  role VARCHAR(80) NOT NULL DEFAULT '',
  quote VARCHAR(400) NOT NULL,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  status VARCHAR(12) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PUBLISHED','HIDDEN')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Inventory. model = produk yang berkas 3D-nya dipakai (kode sendiri kecuali hasil duplikat). image kosong = render bawaan.
-- stock NULL = tidak dilacak (dibuat saat dipesan); boleh minus: uang DP sudah masuk, jadi kekurangannya harus dibeli.
ALTER TABLE skus ADD COLUMN IF NOT EXISTS model VARCHAR(32);
ALTER TABLE skus ADD COLUMN IF NOT EXISTS image VARCHAR(80);
ALTER TABLE skus ADD COLUMN IF NOT EXISTS model_file VARCHAR(80);  -- GLB unggahan admin, menggantikan public/models/<model>.glb
ALTER TABLE skus ADD COLUMN IF NOT EXISTS stock INT;
ALTER TABLE skus ADD COLUMN IF NOT EXISTS min_stock INT NOT NULL DEFAULT 0;
UPDATE skus SET model=code WHERE model IS NULL;
CREATE TABLE IF NOT EXISTS stock_moves (
  id BIGSERIAL PRIMARY KEY,
  sku_id UUID NOT NULL REFERENCES skus(id),
  delta INT NOT NULL,
  balance INT NOT NULL,                      -- stok sesudah perubahan
  kind VARCHAR(8) NOT NULL,                  -- IN | OUT | COUNT | ORDER
  note VARCHAR(200) NOT NULL DEFAULT '',
  order_id UUID REFERENCES orders(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS stock_moves_sku ON stock_moves(sku_id, id DESC);

-- CMS. Bagian yang tidak punya baris memakai isi bawaan di src/lib/content.ts.
CREATE TABLE IF NOT EXISTS content (
  section VARCHAR(20) PRIMARY KEY,
  live JSONB,
  draft JSONB,                               -- NULL = tidak ada perubahan yang menunggu terbit
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Salinan ketentuan yang disetujui pelanggan saat proof dikunci. NULL = dikunci sebelum ada ketentuan tertulis.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS terms JSONB;

-- Kunci layanan yang diisi admin di /ops/services, terenkripsi AES-256-GCM (src/lib/config.ts). Mendahului isi .env.
CREATE TABLE IF NOT EXISTS settings (
  key VARCHAR(40) PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Harga dan pengadaan. base_hpp = harga dasar dari vendor atau biaya sendiri. publish_price 0 = dihitung dari margin.
ALTER TABLE skus ADD COLUMN IF NOT EXISTS vendor VARCHAR(80) NOT NULL DEFAULT '';
ALTER TABLE skus ADD COLUMN IF NOT EXISTS publish_price INT NOT NULL DEFAULT 0 CHECK (publish_price >= 0);
ALTER TABLE skus ADD COLUMN IF NOT EXISTS avg_cost NUMERIC(14,2);     -- biaya rata-rata bergerak dari stok yang ada
ALTER TABLE orders ADD COLUMN IF NOT EXISTS total_cost NUMERIC(14,2); -- biaya standar, dibekukan saat proof dikunci
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cost_closed_on DATE;      -- semua tagihan vendor pesanan ini sudah dicatat
ALTER TABLE payments ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ;

-- Pembelian, biaya, dan setoran yang dicatat admin. Tidak pernah dihapus: pembatalan memakai void_on dan jurnal balik.
CREATE TABLE IF NOT EXISTS bills (
  id UUID PRIMARY KEY,
  category VARCHAR(12) NOT NULL,             -- kunci CATEGORIES di src/lib/accounts.ts
  date DATE NOT NULL,
  due_date DATE,
  vendor VARCHAR(80) NOT NULL DEFAULT '',
  ref VARCHAR(60) NOT NULL DEFAULT '',       -- nomor nota vendor
  note VARCHAR(200) NOT NULL DEFAULT '',
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  order_id UUID REFERENCES orders(id),
  sku_id UUID REFERENCES skus(id),
  qty INT,
  paid_on DATE,
  void_on DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS bills_date ON bills(date DESC, created_at DESC);

-- Buku besar berpasangan. Hanya ditambah oleh src/lib/ledger.ts; `source` menjamin satu kejadian dijurnal sekali.
CREATE TABLE IF NOT EXISTS journal_entries (
  id BIGSERIAL PRIMARY KEY,
  source VARCHAR(60) UNIQUE NOT NULL,
  date DATE NOT NULL,
  memo VARCHAR(300) NOT NULL,
  flow VARCHAR(10),                          -- kelompok arus kas; NULL = tidak menyentuh kas
  order_id UUID REFERENCES orders(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS journal_date ON journal_entries(date, id);
CREATE INDEX IF NOT EXISTS journal_order ON journal_entries(order_id);
CREATE TABLE IF NOT EXISTS journal_lines (
  entry_id BIGINT NOT NULL REFERENCES journal_entries(id),
  account VARCHAR(8) NOT NULL,
  debit NUMERIC(16,2) NOT NULL DEFAULT 0 CHECK (debit >= 0),
  credit NUMERIC(16,2) NOT NULL DEFAULT 0 CHECK (credit >= 0),
  CHECK ((debit = 0) <> (credit = 0))
);
CREATE INDEX IF NOT EXISTS journal_lines_entry ON journal_lines(entry_id);
CREATE INDEX IF NOT EXISTS journal_lines_account ON journal_lines(account);

-- Nilai rupiah tiap mutasi stok. Mutasi lama dinilai dengan harga dasar, lalu selisihnya dijadikan saldo awal.
ALTER TABLE stock_moves ADD COLUMN IF NOT EXISTS unit_cost NUMERIC(14,2);
ALTER TABLE stock_moves ADD COLUMN IF NOT EXISTS value NUMERIC(16,2);
ALTER TABLE stock_moves ADD COLUMN IF NOT EXISTS bill_id UUID REFERENCES bills(id);
UPDATE stock_moves m SET unit_cost=s.base_hpp, value=m.delta*s.base_hpp, kind=CASE WHEN m.kind='COUNT' AND m.balance=m.delta THEN 'OPEN' ELSE m.kind END FROM skus s WHERE s.id=m.sku_id AND m.value IS NULL;
INSERT INTO stock_moves (sku_id,delta,balance,kind,note,unit_cost,value)
  SELECT s.id, 0, COALESCE(s.stock,0), 'OPEN', 'Penyesuaian nilai saldo awal', s.base_hpp, COALESCE(s.stock,0)*s.base_hpp - m.total
  FROM skus s JOIN (SELECT sku_id, SUM(value) AS total FROM stock_moves GROUP BY sku_id) m ON m.sku_id=s.id
  WHERE s.avg_cost IS NULL AND COALESCE(s.stock,0)*s.base_hpp <> m.total;
UPDATE skus SET avg_cost=base_hpp WHERE avg_cost IS NULL AND stock IS NOT NULL;

-- Pengaturan pajak: hanya ditambah, baris terakhir yang berlaku, sisanya riwayat. Bentuknya Tax di src/lib/tax.ts.
CREATE TABLE IF NOT EXISTS tax_settings (
  id BIGSERIAL PRIMARY KEY,
  value JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- PPN dibekukan saat proof dikunci dan dibagi ke DP dan pelunasan. total_price dan payments.amount sudah termasuk PPN.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS ppn INT NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tax JSONB;                 -- tarif saat itu; NULL = dikunci sebelum ada pengaturan pajak
ALTER TABLE orders ADD COLUMN IF NOT EXISTS contact_npwp VARCHAR(16);
-- Titik Google Maps tujuan, dan alamat terakhir pelanggan untuk mengisi pesanan berikutnya.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_map TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS shipping JSONB;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS ppn INT NOT NULL DEFAULT 0;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS tax_invoice VARCHAR(17); -- nomor seri faktur pajak dari Coretax
-- amount = sebelum pajak; yang dibayar ke vendor = amount + ppn - pph.
ALTER TABLE bills ADD COLUMN IF NOT EXISTS ppn INT NOT NULL DEFAULT 0;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS pph INT NOT NULL DEFAULT 0;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS pph_kind VARCHAR(5);
ALTER TABLE bills ADD COLUMN IF NOT EXISTS tax_invoice VARCHAR(17);
ALTER TABLE bills ADD COLUMN IF NOT EXISTS period VARCHAR(7);          -- masa pajak (YYYY-MM) untuk setoran pajak

-- Produk yang dihapus tetap disimpan: pesanan, stok, dan jurnal lama merujuk ke barisnya, dan seed tidak menambahkannya lagi.
ALTER TABLE skus ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- Tim dan peran. code CEO = semua akses dan tidak bisa diubah; shared = peran yang dipakai OPS_PASSWORD.
CREATE TABLE IF NOT EXISTS staff_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(12) UNIQUE,
  name VARCHAR(60) NOT NULL,
  permissions JSONB NOT NULL DEFAULT '[]',
  shared BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS staff_roles_name ON staff_roles(LOWER(name));
-- Hanya saat tabel masih kosong, supaya peran yang dihapus CEO tidak muncul lagi.
INSERT INTO staff_roles (code, name, permissions, shared, created_at) SELECT v.code, v.name, v.permissions::jsonb, v.shared, NOW() + v.n * INTERVAL '1 millisecond' FROM (VALUES
  (0, 'CEO', 'CEO', '[]', FALSE),
  (1, NULL, 'Finance', '["overview","tasks","finance","finance:edit","orders"]', FALSE),
  (2, NULL, 'Operasional', '["operations","tasks","orders","production","qc","inventory","inventory:edit","customers"]', FALSE),
  (3, 'TEAM', 'Produksi', '["tasks","production","qc"]', TRUE)
) AS v(n, code, name, permissions, shared) WHERE NOT EXISTS (SELECT 1 FROM staff_roles);
CREATE TABLE IF NOT EXISTS staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254) UNIQUE NOT NULL,
  role_id UUID NOT NULL REFERENCES staff_roles(id),
  password_hash TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  invite_hash CHAR(64),                      -- tautan aktivasi atau atur ulang, sekali pakai
  invite_until TIMESTAMPTZ,
  last_login TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS staff_sessions (
  token_hash CHAR(64) PRIMARY KEY,
  staff_id UUID NOT NULL REFERENCES staff(id),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS staff_sessions_staff ON staff_sessions(staff_id);
-- Siapa melakukan apa. actor disalin, supaya catatan lama tidak berubah saat nama diganti.
CREATE TABLE IF NOT EXISTS staff_log (
  id BIGSERIAL PRIMARY KEY,
  staff_id UUID REFERENCES staff(id),
  actor VARCHAR(200) NOT NULL,
  action VARCHAR(120) NOT NULL,
  target VARCHAR(200) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS staff_log_staff ON staff_log(staff_id, id DESC);
ALTER TABLE order_events ADD COLUMN IF NOT EXISTS actor VARCHAR(200);

-- Konfirmasi penerimaan dari pelanggan: nama, waktu, foto, dan pernyataan yang dicentang.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS receipt JSONB;

-- Papan kerja. auto_key = tugas standar yang mengikuti status pesanan (lihat src/lib/board.ts); rev mencegah dua penyunting saling menimpa.
CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(160) NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  kind VARCHAR(12) NOT NULL,
  status VARCHAR(8) NOT NULL DEFAULT 'TODO' CHECK (status IN ('TODO','DOING','REVIEW','DONE')),
  priority VARCHAR(8) NOT NULL DEFAULT 'NORMAL',
  due_date DATE,
  order_id UUID REFERENCES orders(id),
  assignee_id UUID REFERENCES staff(id),
  auto_key VARCHAR(12),
  checklist JSONB NOT NULL DEFAULT '[]',     -- [{text, done}]
  position INT NOT NULL DEFAULT 0,
  rev INT NOT NULL DEFAULT 1,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_by VARCHAR(200) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  done_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS tasks_auto ON tasks(order_id, auto_key);
CREATE INDEX IF NOT EXISTS tasks_board ON tasks(status, position) WHERE NOT archived;
CREATE TABLE IF NOT EXISTS task_comments (
  id BIGSERIAL PRIMARY KEY,
  task_id UUID NOT NULL REFERENCES tasks(id),
  staff_id UUID REFERENCES staff(id),
  actor VARCHAR(200) NOT NULL,
  body VARCHAR(1000) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS task_comments_task ON task_comments(task_id, id);

-- Pembatalan (status CANCELLED). cancel_fee = biaya yang ditahan; sisa pembayarannya harus dikembalikan, dan refunded_on terisi sesudahnya.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancel_fee NUMERIC(14,2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refunded_on DATE;
