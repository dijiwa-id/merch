// Siklus penuh DRAFT -> DONE plus percobaan curang. Jalankan terhadap `npm run dev`:
//   ADMIN_PASSWORD=... (kalau diatur) OPS_PASSWORD=... node scripts/e2e.mjs [http://localhost:3000]
import assert from "node:assert/strict";
import { deflateSync, crc32 } from "node:zlib";

const base = process.argv[2] ?? "http://localhost:3000";
const client = () => {
  const jar = {};
  const call = async (path, method = "POST", payload) => {
    const form = payload instanceof FormData;
    const res = await fetch(`${base}/api/v1/${path}`, { method, headers: { cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; "), ...(form || !payload ? {} : { "content-type": "application/json" }) }, body: form ? payload : payload && JSON.stringify(payload) });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(";"); const i = kv.indexOf("="); jar[kv.slice(0, i)] = kv.slice(i + 1); }
    return { status: res.status, data: res.headers.get("content-type")?.includes("json") ? await res.json() : null };
  };
  return Object.assign(call, { jar });
};
const png = (w, h) => {
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), crc = Buffer.alloc(4); len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(b)); return Buffer.concat([len, b, crc]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8;
  return new Blob([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.alloc((w + 1) * h, 120))), chunk("IEND", Buffer.alloc(0))]);
};
const ok = (r, status = 200) => { assert.equal(r.status, status, JSON.stringify(r.data)); return r.data; };
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

const me = client(), thief = client(), ops = client();
const brief = { segment: "WEDDING", budget: 15_000_000, qty: 200, targetDate: day(45) };

const { tiers, featured } = ok(await me("budget/allocate", "POST", brief));
assert.equal(tiers.length, 3);
assert.ok(!/hpp|margin/i.test(JSON.stringify([tiers, featured])), "biaya internal bocor ke pelanggan");
assert.ok(featured.items.length > 1 && featured.total > 0, "paket pilihan hero");
ok(await me("budget/allocate", "POST", { ...brief, qty: -5 }), 400);
ok(await me("budget/allocate", "POST", { ...brief, targetDate: "2027-02-31" }), 400);

const tier = tiers.at(-1);
const make = { ...brief, mood: "luxury", main: "Raka & Nadia", sub: "25 . 01 . 2027", packaging: tier.packaging.code, skus: tier.items.map((i) => i.sku.code) };
const who = { name: "Raka Uji", phone: "0812-3456-7890", email: `Raka${Date.now()}@Example.com`, password: "rahasia-123", company: "", address: "", consent: "yes", terms: "yes" };
ok(await me("orders", "POST", make), 400); // belum mengisi data diri
for (const salah of [{ phone: "0812" }, { email: "raka@" }, { name: "" }, { consent: "" }, { terms: "" }, { password: "pendek" }]) ok(await me("profile", "PUT", { ...who, ...salah }), 400);
const saved = ok(await me("profile", "PUT", who));
assert.equal(saved.phone, "+6281234567890");
assert.equal(saved.email, who.email.toLowerCase());
assert.ok(!("password" in saved));
ok(await me("orders", "POST", { ...make, segment: "CORPORATE" }), 400); // korporat wajib nama perusahaan
const { id } = ok(await me("orders", "POST", make));
ok(await me("orders", "POST", { ...make, skus: ["tidak-ada"] }), 400);

let view = ok(await me(`orders/${id}`, "PATCH", { qty: 210 }));
assert.equal(view.order.total_price, view.total);
ok(await me(`orders/${id}`, "PATCH", { qty: 5 }), 409);
ok(await me(`orders/${id}`, "PATCH", { items: [{ id: view.order.items[0].id, technique: "PALSU" }] }), 400);
ok(await me(`orders/${id}`, "PATCH", { items: [{ id: view.order.items[0].id, design: { ...view.order.items[0].design, qr: "javascript:alert(1)" } }] }), 400);
await thief("brand-kits", "POST", { name: "x", ink: "#000000", accent: "#ffffff", font: "serif" });
ok(await thief(`orders/${id}`, "PATCH", { qty: 100 }), 404);
ok(await thief("studio/generate", "POST", { orderId: id, itemId: view.order.items[0].id, mood: "luxury" }), 404);

const gen = ok(await me("studio/generate", "POST", { orderId: id, itemId: view.order.items[0].id, mood: "nusantara" }));
assert.ok(gen.proposals.length >= 3 && gen.proposals.every((p) => p.score >= 80));
view = ok(await me(`orders/${id}`, "PATCH", { budget: 30_000_000, items: [{ id: view.order.items[0].id, design: gen.proposals[0].design }] }));

// Kredit AI: gambar hanya untuk pembeli, dan satu pembayaran hanya dihitung sekali.
const image = { orderId: id, itemId: view.order.items[0].id, model: "gemini", prompt: "burung merak dan melati" };
ok(await me("studio/image", "POST", { ...image, model: "palsu" }), 400);
ok(await thief("studio/image", "POST", image), 404);
assert.ok([402, 503].includes((await me("studio/image", "POST", image)).status), "gambar AI tanpa membeli kredit");
ok(await me("credits", "POST", { pack: "gratis" }), 400);
const creditPay = ok(await me("credits", "POST", { pack: "kecil" })).url.split("/").pop();
await Promise.all([me(`payments/${creditPay}/simulate`), me(`payments/${creditPay}/simulate`)]);
const after = ok(await me("studio/generate", "POST", { orderId: id, itemId: view.order.items[0].id, mood: "nusantara" }));
assert.ok(after.credits - gen.credits >= 19 && after.credits - gen.credits <= 20, "kredit tidak bertambah tepat sekali");

const svg = new FormData(); svg.set("file", new Blob(["<svg onload=alert(1)>"], { type: "image/png" }), "a.png");
ok(await me("files", "POST", svg), 415);

const page = async (jar, path) => (await fetch(base + path, { headers: { cookie: Object.entries(jar ?? {}).map(([k, v]) => `${k}=${v}`).join("; ") } })).text();
const version = (await page(me.jar, `/studio/proof/${id}`)).match(/name="version" value="([0-9A-F]{10})"/)[1];
const proof = (over = {}, at = view) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ rev: at.order.rev, total: at.total, spelling: "yes", color: "yes", terms: "yes", version, name: "Raka", phone: "0812 0000 0000", street: "Jl. Contoh No. 1", district: "Coblong", city: "Bandung", province: "Jawa Barat", postal: "40132", landmark: "", map: "-6.8915, 107.6107", ...over })) f.set(k, String(v));
  for (const i of at.order.items) {
    const a = i.sku.print_area_spec, px = (mm) => Math.round(((mm + 2 * a.bleed_mm) / 25.4) * a.min_dpi);
    f.set(`print-${i.id}`, png(over.small ? 10 : px(a.width_mm), px(a.height_mm)), "p.png");
    f.set(`mockup-${i.id}`, png(400, 400), "m.png");
  }
  return f;
};
ok(await me(`orders/${id}/lock-proof`, "POST", proof({ spelling: "no" })), 400);
ok(await me(`orders/${id}/lock-proof`, "POST", proof({ terms: "no" })), 400);
ok(await me(`orders/${id}/lock-proof`, "POST", proof({ version: "KEDALUWARSA" })), 409);
ok(await me(`orders/${id}/lock-proof`, "POST", proof({ small: true })), 400);
ok(await me(`orders/${id}/lock-proof`, "POST", proof({ rev: 0 })), 409);
for (const salah of [{ street: "" }, { district: "" }, { province: "Atlantis" }, { postal: "123" }, { map: "" }, { map: "rumah saya" }, { map: "https://jahat.id/maps?q=-6.9,107.6" }, { map: "40.7,-74.0" }]) ok(await me(`orders/${id}/lock-proof`, "POST", proof(salah)), 400); // alamat lengkap dan titik peta wajib
ok(await me(`orders/${id}/lock-proof`, "POST", proof({ total: view.total - 1 })), 409);
ok(await thief(`orders/${id}/lock-proof`, "POST", proof()), 404);
ok(await me(`orders/${id}/pay`), 409);
ok(await me(`orders/${id}/lock-proof`, "POST", proof()));
ok(await me(`orders/${id}`, "PATCH", { qty: 300 }), 409);

const job = (to, extra = {}) => { const f = new FormData(); f.set("to", to); for (const [k, v] of Object.entries(extra)) f.set(k, v); return [`ops/jobs/${id}/status`, "PATCH", f]; };
ok(await me(...job("PREFLIGHT")), 401);
ok(await ops("ops/login", "POST", { password: "salah" }), 401);
ok(await ops("ops/login", "POST", { password: process.env.OPS_PASSWORD }));
ok(await ops(...job("PREFLIGHT")), 409); // belum bayar DP

const [a, b] = await Promise.all([me(`orders/${id}/pay`), me(`orders/${id}/pay`)]);
assert.equal(ok(a).url, ok(b).url, "klik ganda membuat dua tagihan");
const payId = a.data.url.split("/").pop();
ok(await me("webhooks/payment", "POST", { order_id: `${view.order.order_number}-DP`, status_code: "200", gross_amount: "1.00", transaction_status: "settlement", signature_key: "palsu" }), 403);
ok(await me(`payments/${payId}/simulate`));
ok(await me(`payments/${payId}/simulate`)); // notifikasi berulang tidak mengubah apa pun

ok(await ops(...job("DONE")), 409);
assert.ok((await page(me.jar, `/orders/${id}`)).includes("Membatalkan pesanan") && !(await page(null, `/orders/${id}`)).includes("Membatalkan pesanan"), "biaya pembatalan hanya untuk pemesan");
ok(await ops(...job("PREFLIGHT")));
ok(await ops(...job("PRODUCTION", { note: "cek manual ok" })));
ok(await ops(...job("QC_APPROVED")), 400); // tanpa foto
ok(await ops(...job("QC_APPROVED", { photo: png(50, 50) })));
ok(await ops(...job("DISPATCHED", { tracking: "JNE123456" })), 409); // belum lunas
ok(await me(`payments/${ok(await me(`orders/${id}/pay`)).url.split("/").pop()}/simulate`));
const terima = (c, over = {}, foto = [png(60, 60), png(50, 50)]) => { const f = new FormData(); for (const [k, v] of Object.entries({ name: "Satpam Uji", note: "Kotak utuh", received: "yes", good: "yes", ...over })) f.append(k, v); foto.forEach((x) => f.append("photos", x, "foto.png")); return c(`orders/${id}/receipt`, "POST", f); };
ok(await terima(me), 409); // belum dikirim
ok(await ops(...job("DISPATCHED", { tracking: "JNE123456" })));
const cerita = (c, over = {}) => c(`orders/${id}/testimonial`, "PUT", { name: "Uji <b>E2E</b>", role: "Pernikahan", quote: `Testimoni uji ${id}`, rating: "4", consent: "yes", ...over });
ok(await cerita(me), 409); // belum selesai
ok(await terima(client()), 401); // tamu tanpa sesi
 ok(await terima(thief), 404);
for (const s of [{ received: "" }, { good: "" }, { name: "" }]) ok(await terima(me, s), 400);
ok(await terima(me, {}, []), 400); ok(await terima(me, {}, Array(4).fill(png(9, 9))), 400); ok(await terima(me, {}, [new Blob(["<svg/>"])]), 415);
const dua = await Promise.all([terima(me), terima(me)]); assert.deepEqual(dua.map((r) => r.status).sort(), [200, 409], "konfirmasi ganda");
ok(await ops(...job("DONE")), 409); // sudah diselesaikan pelanggan
assert.ok((await page(me.jar, `/orders/${id}`)).includes("Satpam Uji") && !(await page(null, `/orders/${id}`)).includes("Satpam Uji"), "bukti penerimaan hanya untuk pemesan dan tim");
assert.ok((await page(ops.jar, `/ops/orders/${id}`)).includes("Satpam Uji"), "tim melihat bukti penerimaan");
ok(await cerita(thief), 409); ok(await cerita(me, { rating: "6" }), 400); ok(await cerita(me, { consent: "" }), 400);
const kisah = ok(await cerita(me)).id;

ok(await thief(`orders/${id}/reorder`), 404);
const again = ok(await me(`orders/${id}/reorder`)).id;
assert.notEqual(again, id);
// Pembatalan: hanya bagian keuangan, uang yang dikembalikan dicatat sekali, dan pesanannya berhenti.
{
  const admin = client(), batal = ok(await me(`orders/${id}/reorder`)).id, v = ok(await me(`orders/${batal}`, "PATCH", {})), isi = { status: "PROOF_LOCKED", fee: 0, note: "Uji pembatalan" };
  ok(await admin("ops/login", "POST", { password: process.env.ADMIN_PASSWORD || process.env.OPS_PASSWORD }));
  ok(await me(`ops/orders/${batal}/cancel`, "POST", isi), 401); if (process.env.ADMIN_PASSWORD) ok(await ops(`ops/orders/${batal}/cancel`, "POST", isi), 403);
  ok(await admin(`ops/orders/${batal}/cancel`, "POST", isi), 409); // belum dikunci
  ok(await me(`orders/${batal}/lock-proof`, "POST", proof({}, v)));
  ok(await me(`payments/${ok(await me(`orders/${batal}/pay`)).url.split("/").pop()}/simulate`));
  assert.ok((await page(admin.jar, `/ops/orders/${batal}`)).includes("Batalkan pesanan") && !(await page(ops.jar, `/ops/orders/${batal}`)).includes("Batalkan pesanan"), "formulir batal hanya untuk keuangan");
  ok(await admin(`ops/orders/${batal}/cancel`, "POST", isi), 409); // layar basi: DP sudah masuk
  ok(await admin(`ops/orders/${batal}/cancel`, "POST", { ...isi, status: "DP_PAID", fee: v.total }), 400);
  ok(await admin(`ops/orders/${batal}/cancel`, "POST", { ...isi, status: "DP_PAID" }));
  ok(await me(`orders/${batal}/pay`), 409);
  assert.ok((await page(me.jar, `/orders/${batal}`)).includes("akan kami kembalikan") && !(await page(null, `/orders/${batal}`)).includes("akan kami kembalikan"), "jumlah pengembalian hanya untuk pemesan");
  assert.ok((await page(admin.jar, "/ops/overview/finance")).includes(v.order.order_number), "pengembalian muncul di dashboard");
  ok(await me(`ops/orders/${batal}/refunded`), 401);
  ok(await admin(`ops/orders/${batal}/refunded`)); ok(await admin(`ops/orders/${batal}/refunded`), 409);
  for (const p of ["/orders", "/finance"]) assert.ok((await page(me.jar, p)).includes(v.order.order_number), p);
}
// Akun: pesanan bisa dibuka dari perangkat lain, dan sesi lama mati setelah keluar atau ganti kata sandi.
const hp = client(), cek = (c, status) => c(`orders/${again}`, "PATCH", { qty: 210 }).then((r) => ok(r, status));
ok(await thief("profile", "PUT", who), 409); // email sudah terdaftar
ok(await hp("auth/login", "POST", { ...who, password: "salah-sekali" }), 401);
await cek(hp, 401);
ok(await hp("auth/login", "POST", who));
await cek(hp, 200);
const tamu = client(); tamu.jar.djw_session = view.order.user_id; await cek(tamu, 401); // UUID pengguna bukan kunci masuk
const curian = client(); curian.jar.djw_session = hp.jar.djw_session;
ok(await hp("auth/logout")); await cek(curian, 401);
ok(await me("auth/password", "PUT", { current: "salah-sekali", password: "baru-12345" }), 400);
ok(await hp("auth/login", "POST", who));
ok(await me("auth/password", "PUT", { current: who.password, password: "baru-12345" }));
await cek(hp, 401); await cek(me, 200);
ok(await me(`ops/customers/${view.order.user_id}/reset`), 401);
const admin = client();
ok(await admin("ops/login", "POST", { password: process.env.ADMIN_PASSWORD || process.env.OPS_PASSWORD }));
ok(await me("ops/settings", "PATCH", { kind: "machine", id: "DTF", value: 1 }), 401);
// Testimoni baru tampil setelah disetujui, dan hilang lagi begitu pelanggan mengubahnya.
const tampil = async () => (await (await fetch(base)).text()).includes(`Testimoni uji ${id}`);
assert.equal(await tampil(), false);
ok(await me(`ops/testimonials/${kisah}`, "PATCH", { status: "PUBLISHED" }), 401);
ok(await admin(`ops/testimonials/${kisah}`, "PATCH", { status: "PUBLISHED" })); assert.equal(await tampil(), true);
ok(await cerita(me)); assert.equal(await tampil(), false);
ok(await admin("ops/settings", "PATCH", { kind: "machine", id: "DTF", value: 0 }), 400);
ok(await admin("ops/settings", "PATCH", { kind: "machine", id: "TIDAK-ADA", value: 5 }), 404);
// Inventory: biaya dan stok tidak pernah sampai ke pelanggan. CMS: draf hanya terlihat admin sampai diterbitkan.
assert.ok(!/"(stock|min_stock|base_hpp|margin_pct|publish_price|vendor|avg_cost|total_cost)"/.test(JSON.stringify(view)), "data internal bocor ke pelanggan");
// Dokumen: tautan yang diteruskan memuat proof dan ketentuannya, tetapi alamat dan telepon hanya untuk pemesan.
const invoice = (await page(me.jar, `/orders/${id}`)).match(/\/invoice\/[0-9a-f-]{36}/)[0];
assert.ok((await page({}, "/terms")).includes(version) && (await page({}, `/orders/${id}/terms`)).includes(version) && (await page({}, "/order-guide")).includes("Final Proof"), "halaman ketentuan dan cara pesan terbuka untuk umum");
for (const [path, must] of [[`/orders/${id}/proof`, version], [invoice, "Dari"]]) {
  const mine = await page(me.jar, path), shared = await page(null, path);
  assert.ok(mine.includes("Jl. Contoh No. 1") && mine.includes(must) && shared.includes(must), path);
  assert.ok(!/Jl\. Contoh|812 ?0000/.test(shared), `kontak bocor di ${path}`);
}
const produk = view.order.items[0].sku.id, home = async (jar, path = "/") => (await fetch(base + path, { headers: { cookie: jar ? `djw_ops=${jar.djw_ops}` : "" } })).text();
for (const [path, method] of [[`ops/skus/${produk}`, "PUT"], [`ops/skus/${produk}/stock`, "POST"], [`ops/skus/${produk}/copy`, "POST"], ["ops/files", "POST"], ["ops/content", "POST"], ["ops/content/testimonials", "PUT"]]) ok(await me(path, method, {}), 401);
ok(await admin(`ops/skus/${produk}/stock`, "POST", { kind: "IN", qty: 0 }), 400);
// Keuangan: hanya admin, dan pesanan yang sudah dikirim muncul di jurnal tepat sekali dengan debit sama dengan kredit.
for (const [path, method] of [["ops/bills", "POST"], [`ops/bills/${id}`, "PATCH"], [`ops/orders/${id}/close-cost`, "POST"], ["ops/journal", "GET"]]) { ok(await me(path, method), 401); if (process.env.ADMIN_PASSWORD) ok(await ops(path, method), 403); }
const nota = ok(await admin("ops/bills", "POST", { category: "ORDER", order_id: id, vendor: "=1+1 Vendor uji", amount: 250_000 })).id;
const lihat = async (path) => (await fetch(base + path, { headers: { cookie: `djw_ops=${admin.jar.djw_ops}` } })).text();
const rows = (await lihat("/api/v1/ops/journal?p=month")).split("\r\n").slice(1).map((r) => r.split(";")), jumlah = (i) => Math.round(rows.reduce((n, r) => n + Number(r[i].replace(",", ".")), 0) * 100);
assert.equal(jumlah(5), jumlah(6), "jurnal tidak seimbang");
assert.equal(rows.filter((r) => r[2].includes(`Penjualan ${view.order.order_number},`) && r[3] === '"4-1000"').length, 1, "penjualan harus dijurnal sekali");
ok(await admin(`ops/bills/${nota}`, "PATCH", { action: "void" })); ok(await admin(`ops/bills/${nota}`, "PATCH", { action: "void" }), 409);
ok(await admin(`ops/orders/${id}/close-cost`)); ok(await admin(`ops/orders/${id}/close-cost`), 409);
for (const path of ["/ops/overview", "/ops/overview/finance", "/ops/overview/operations", "/ops/finance/neraca"]) { const h = await lihat(path); assert.ok(h.includes("<h1") && !h.includes("idak seimbang"), path); }
// Hanya penolakannya yang diuji di sini, supaya produk di data Anda tidak ikut nonaktif; hapus dan pulihkan diuji di inventory.test.ts.
ok(await me(`ops/skus/${produk}`, "DELETE"), 401); if (process.env.ADMIN_PASSWORD) ok(await ops(`ops/skus/${produk}`, "DELETE"), 403);
ok(await admin("ops/skus/00000000-0000-4000-8000-000000000000", "DELETE"), 404); ok(await admin(`ops/skus/${produk}`, "PATCH"), 404);
for (const [path, method] of [["ops/services/midtrans", "PUT"], ["ops/services/midtrans", "DELETE"], ["ops/services/midtrans/test", "POST"]]) ok(await me(path, method, {}), 401);
// Sesi admin tanpa kata sandi tidak cukup untuk menyentuh kunci layanan.
ok(await admin("ops/services/n8n", "PUT", { N8N_WEBHOOK_URL: "https://x.test" }), 403); ok(await admin("ops/services/n8n", "DELETE", { password: "salah" }), 403);
const glb = new FormData(); glb.set("model", new Blob(["bukan model"]), "x.glb"); ok(await admin("ops/files", "POST", glb), 415);
const judul = `Judul uji ${id}`;
ok(await admin("ops/content/tidak-ada", "PUT", {}), 404); ok(await admin("ops/content/testimonials", "PUT", { title: "" }), 400);
ok(await admin("ops/content/testimonials", "PUT", { title: judul }));
const pasal = (text) => ({ title: "Ketentuan uji", intro: "x", effective: "besok", fees: { DP_PAID: 15, PREFLIGHT: 30, PRODUCTION: 50 }, sections: [{ title: "Pembatalan", text }] });
ok(await admin("ops/content/legal", "PUT", pasal("Tanpa tabel")), 400); ok(await admin("ops/content/legal", "PUT", { ...pasal("[tabel pembatalan]"), fees: { DP_PAID: 60, PREFLIGHT: 30, PRODUCTION: 50 } }), 400);
ok(await admin("ops/content/legal", "PUT", pasal("[tabel pembatalan]")));
assert.ok((await home(admin.jar, "/terms?preview=1")).includes("Ketentuan uji") && !(await home(null, "/terms?preview=1")).includes("Ketentuan uji"), "draf ketentuan hanya terlihat admin");
assert.ok((await home(admin.jar, `/orders/${id}/terms`)).includes(version), "pesanan lama tetap memakai ketentuan yang disetujui");
ok(await admin("ops/content/gallery", "PUT", { title: judul, text: "x", button: "Rancang", autoplay: false, items: [] }), 400);
ok(await admin("ops/content/gallery", "PUT", { title: `Galeri ${judul}`, text: "x", button: "Rancang", autoplay: false, items: [{ image: "/photos/galeri-kipas.webp", image_alt: "", title: "Foto uji", text: "", href: "/catalog" }] }));
assert.ok((await home(admin.jar, "/?preview=1")).includes("Foto uji") && !(await home({}, "/")).includes("Foto uji"), "draf galeri hanya terlihat admin");
assert.ok(!(await home(null, "/?preview=1")).includes(judul), "draf bocor ke pengunjung");
assert.ok((await home(admin.jar, "/?preview=1")).includes(judul) && !(await home(admin.jar)).includes(judul));
ok(await admin("ops/content", "POST", { action: "discard" })); assert.ok(!(await home(admin.jar, "/?preview=1")).includes(judul));
if (process.env.ADMIN_PASSWORD) { // tim ops tidak boleh menyentuh harga, pelanggan, atau pengaturan
  ok(await ops("ops/settings", "PATCH", { kind: "machine", id: "DTF", value: 1 }), 403);
  ok(await ops(`ops/customers/${view.order.user_id}/reset`), 403);
  ok(await ops(`ops/skus/${view.order.items[0].sku.id}`, "PUT", {}), 403);
  const palsu = client(); palsu.jar.djw_ops = ops.jar.djw_ops.replace(/^ops/, "admin");
  ok(await palsu("ops/settings", "PATCH", { kind: "machine", id: "DTF", value: 1 }), 401);
}
// Satu browser satu peran: masuk sebagai tim mengakhiri sesi pelanggan, dan sebaliknya.
const ganda = client(), siapa = async (c, path = "/") => { const r = await fetch(base + path, { redirect: "manual", headers: { cookie: Object.entries(c.jar).map(([k, v]) => `${k}=${v}`).join("; ") } }); return r.status >= 300 ? r.headers.get("location") : r.text(); };
ok(await ganda("auth/login", "POST", { ...who, password: "baru-12345" })); assert.ok((await siapa(ganda)).includes("Pesanan saya</a><a"), "header pelanggan");
const lama = { ...ganda.jar };
ok(await ganda("ops/login", "POST", { password: process.env.ADMIN_PASSWORD || process.env.OPS_PASSWORD }));
const depan = await siapa(ganda); assert.ok(depan.includes("Ke dashboard") && !depan.includes('href="/signup"'), "header tim");
for (const p of ["/login", "/signup", "/onboarding", "/ops/login"]) assert.equal(await siapa(ganda, p), "/ops", p);
const dobel = client(); Object.assign(dobel.jar, lama, { djw_ops: ganda.jar.djw_ops }); await cek(dobel, 401); // dua cookie sekaligus: tim, bukan pelanggan
const bekas = client(); Object.assign(bekas.jar, lama); await cek(bekas, 401); // sesi pelanggan benar-benar berakhir di server
ok(await ganda("ops/logout")); assert.ok((await siapa(ganda)).includes('href="/login"'), "keluar dari ops tidak menghidupkan pelanggan");
ok(await ganda("ops/login", "POST", { password: process.env.OPS_PASSWORD })); ok(await ganda("auth/login", "POST", { ...who, password: "baru-12345" })); assert.equal(await siapa(ganda, "/ops/queue"), "/ops/login");
ok(await admin(`orders/${id}/pay`), 403);
assert.equal(await siapa(admin, `/orders/${id}`), `/ops/orders/${id}`, "tim tidak dibawa ke halaman pelanggan");
assert.ok((await siapa(admin, `/ops/orders/${id}`)).includes("Jl. Contoh No. 1")); assert.equal(await siapa(client(), `/ops/orders/${id}`), "/ops/login");
assert.ok(!(await siapa(client(), `/orders/${id}`)).includes("Jl. Contoh"), "alamat bocor lewat tautan lacak");
// Peran: tiap orang masuk dengan akunnya sendiri, dan server menolak apa pun di luar hak perannya.
if (process.env.ADMIN_PASSWORD) {
  const cap = Date.now(), peran = Object.fromEntries([...(await siapa(admin, "/ops/team")).matchAll(/<option value="([0-9a-f-]{36})">([^<]+)<\/option>/g)].map((m) => [m[2], m[1]]));
  assert.ok(peran.CEO && peran.Finance && peran.Operasional, "peran bawaan");
  const anggota = async (role, n) => { const c = client(), email = `${n}${cap}@tim.id`, undangan = ok(await admin("ops/team", "POST", { name: `Uji ${n}`, email, role_id: peran[role] })), t = new URL(undangan.url).searchParams.get("token"); ok(await c("ops/activate", "POST", { token: t, password: "tim-rahasia-1" })); ok(await client()("ops/activate", "POST", { token: t, password: "tim-rahasia-2" }), 400); return Object.assign(c, { email, id: undangan.id }); };
  const [ceo, uang, opr] = await Promise.all([anggota("CEO", "ceo"), anggota("Finance", "uang"), anggota("Operasional", "opr")]);
  const buka = async (c, daftar) => { for (const [p, boleh] of Object.entries(daftar)) { const r = await siapa(c, p); assert.ok(boleh ? r.includes("<h1") : r === "/ops/account?denied=1", `${c.email} ${p}: ${r.slice(0, 80)}`); } };
  await Promise.all([
    buka(ceo, { "/ops/overview": 1, "/ops/overview/finance": 1, "/ops/overview/operations": 1, "/ops/team": 1, "/ops/team/roles": 1, "/ops/team/activity": 1, "/ops/services": 1, "/ops/board": 1 }),
    buka(uang, { "/ops/overview": 1, "/ops/overview/finance": 1, "/ops/finance/pajak": 1, "/ops/orders": 1, "/ops/board": 1, "/ops/account": 1, "/ops/overview/operations": 0, "/ops/queue": 0, "/ops/inventory": 0, "/ops/customers": 0, "/ops/settings": 0, "/ops/services": 0, "/ops/team": 0 }),
    buka(opr, { "/ops/overview/operations": 1, "/ops/queue": 1, "/ops/inventory": 1, "/ops/customers": 1, "/ops/board/orders": 1, "/ops/overview": 0, "/ops/overview/finance": 0, "/ops/finance": 0, "/ops/content": 0, "/ops/team": 0 })]);
  for (const p of ["/ops/team", "/ops/board"]) assert.equal(await siapa(me, p), "/ops/login", "klien tidak bisa membuka halaman tim");
  for (const [c, path, method, status] of [[uang, `ops/skus/${produk}`, "PUT", 403], [uang, "ops/team", "POST", 403], [uang, "ops/roles", "POST", 403], [uang, `ops/customers/${view.order.user_id}/reset`, "POST", 403], [opr, "ops/bills", "POST", 403], [opr, "ops/journal", "GET", 403], [opr, "ops/content", "POST", 403], [opr, "ops/settings/tax", "PUT", 403], [ops, "ops/team", "POST", 403], [me, "ops/tasks", "POST", 401], [uang, "ops/bills", "POST", 400], [opr, "ops/settings", "PATCH", 403]]) ok(await c(path, method, method === "GET" ? undefined : {}), status);
  const biaya = "Penjualan sebelum PPN"; assert.ok((await siapa(uang, `/ops/orders/${id}`)).includes(biaya) && !(await siapa(opr, `/ops/orders/${id}`)).includes(biaya) && !(await siapa(ops, `/ops/orders/${id}`)).includes("Sisa tagihan"), "laba hanya untuk keuangan, tagihan bukan untuk produksi");
  ok(await ceo("ops/services/n8n", "DELETE", { password: process.env.ADMIN_PASSWORD }), 403); ok(await ceo("ops/services/n8n", "DELETE", { password: "tim-rahasia-1" })); // diminta kata sandi orang itu sendiri
  // Papan kerja: tugas standar sudah selesai bersama pesanan, dan perubahan tercatat atas nama orangnya.
  const papan = await siapa(opr, `/ops/board?order=${id}`); assert.ok(papan.includes("Periksa berkas cetak") && papan.includes("Pastikan diterima"), "tugas standar");
  const tugas = { title: `<b>Tugas</b> ${cap}`, kind: "PURCHASE", priority: "HIGH", due_date: "2026-01-01", order_id: id, assignee_id: "", checklist: [{ text: "Hubungi vendor", done: false }] }, kartu = ok(await opr("ops/tasks", "POST", tugas)).id;
  ok(await opr("ops/tasks", "POST", { ...tugas, checklist: "x".repeat(9), due_date: "kapan" }), 400);
  ok(await uang(`ops/tasks/${kartu}`, "PATCH", { status: "DOING" })); ok(await uang(`ops/tasks/${kartu}`, "PATCH", { status: "NGAWUR" }), 400); ok(await opr(`ops/tasks/${kartu}/comments`, "POST", { text: "Sudah dihubungi" }));
  ok(await opr(`ops/tasks/${kartu}`, "PUT", { ...tugas, status: "DONE", rev: 1 }), 409); // versi lama
  const isi = await siapa(uang, `/ops/board?task=${kartu}`); assert.ok(isi.includes("Sudah dihubungi") && isi.includes("Uji opr") && !isi.includes("<b>Tugas</b>"), "detail kartu");
  const catatan = await siapa(ceo, "/ops/team/activity"); assert.ok(catatan.includes("Uji uang, Finance") && catatan.includes("Memindahkan tugas ke Dikerjakan"), "catatan aktivitas");
  // Peran berubah langsung berlaku; anggota nonaktif langsung keluar; kata sandi bersama bisa dimatikan.
  const baru = ok(await ceo("ops/roles", "POST", { name: `Konten ${cap}`, permissions: ["content", "team"] })).id, orang = uang.id;
  ok(await ceo(`ops/team/${orang}`, "PATCH", { role_id: baru })); await buka(uang, { "/ops/content": 1, "/ops/finance": 0, "/ops/team": 0 });
  ok(await ceo(`ops/roles/${baru}`, "PUT", { name: `Konten ${cap}`, permissions: ["orders"] })); await buka(uang, { "/ops/content": 0, "/ops/orders": 1 });
  ok(await ceo(`ops/roles/${baru}`, "PUT", { name: `Konten ${cap}`, permissions: ["production"] })); for (const p of [`/ops/orders/${id}`, `/orders/${id}/proof`]) { const h = await siapa(uang, p); assert.ok(h.includes(view.order.order_number) && !/Jl\. Contoh|812 ?0000/.test(h), `alamat hanya untuk yang mengirim: ${p}`); }
  ok(await ceo(`ops/roles/${baru}`, "DELETE"), 409); ok(await ceo(`ops/roles/${peran.CEO}`, "PUT", { name: "Bukan CEO", permissions: ["orders"] }), 404);
  ok(await ceo(`ops/team/${orang}`, "PATCH", { active: false })); ok(await uang("ops/tasks", "POST", tugas), 401); ok(await uang("ops/login", "POST", { email: uang.email, password: "tim-rahasia-1" }), 401);
  const hp2 = client(); ok(await hp2("ops/login", "POST", { email: opr.email, password: "tim-rahasia-1" })); ok(await opr("ops/account", "PUT", { current: "tim-rahasia-1", password: "tim-rahasia-9" })); ok(await hp2("ops/tasks", "POST", tugas), 401);
  const salin = client(); Object.assign(salin.jar, opr.jar); ok(await opr("ops/logout")); ok(await salin("ops/tasks", "POST", tugas), 401);
  ok(await ceo("ops/team/shared", "PUT", { on: false })); try { ok(await ops("ops/tasks", "POST", tugas), 401); ok(await client()("ops/login", "POST", { password: process.env.OPS_PASSWORD }), 403); } finally { ok(await admin("ops/team/shared", "PUT", { on: true })); }
}
const token = new URL(ok(await admin(`ops/customers/${view.order.user_id}/reset`)).url).searchParams.get("token");
ok(await hp("auth/password", "PUT", { token: token.replace(/.$/, (c) => (c === "0" ? "1" : "0")), password: "reset-12345" }), 400);
ok(await hp("auth/password", "PUT", { token, password: "reset-12345" }));
await cek(hp, 200); await cek(me, 401);
ok(await hp("auth/password", "PUT", { token, password: "reset-67890" }), 400); // sekali pakai
const tebak = await Promise.all(Array.from({ length: 14 }, () => thief("auth/login", "POST", { ...who, password: "tebakan-1" })));
assert.ok(tebak.some((r) => r.status === 429) && tebak.every((r) => r.status !== 200), "tebakan kata sandi tidak dibatasi");
console.log(JSON.stringify({ lulus: true, selesai: id, draft: again, nomor: view.order.order_number }));
