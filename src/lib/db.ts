import { existsSync, readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { loadConfig } from "./config.ts";

type Row = Record<string, any>;
export type Tx = { query<T = Row>(sql: string, params?: unknown[]): Promise<T[]> };
type Db = Tx & { tx<T>(fn: (t: Tx) => Promise<T>): Promise<T> };

export const DATA_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.DATA_DIR || "./data");

// NUMERIC jadi number dan DATE tetap teks "YYYY-MM-DD": tidak ada geseran zona waktu.
const NUMERIC = 1700, DATE = 1082;

async function connect(): Promise<Db> {
  let db: Db;
  let exec: (sql: string) => Promise<unknown>;
  if (process.env.DATABASE_URL) {
    const { default: pg } = await import("pg");
    pg.types.setTypeParser(NUMERIC, Number);
    pg.types.setTypeParser(DATE, (v) => v);
    // Batas waktu: database yang macet menggagalkan satu permintaan, bukan menahan semua koneksi. JIT dimatikan karena menyusun query-nya lebih lama daripada menjalankannya.
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10_000, statement_timeout: 60_000, query_timeout: 65_000, idle_in_transaction_session_timeout: 60_000, keepAlive: true, options: "-c jit=off" });
    // Tanpa pendengar ini, koneksi menganggur yang diputus server database mematikan proses Node.
    pool.on("error", (e) => console.error("PostgreSQL", e.message));
    // Satu kiriman adalah satu transaksi: proses lain yang menyala bersamaan menunggu, bukan ikut membuat tabel yang sama.
    exec = (sql) => pool.query(`SELECT pg_advisory_xact_lock(7300);\n${sql}`);
    db = {
      query: async (sql, params) => (await pool.query(sql, params)).rows,
      async tx(fn) {
        const c = await pool.connect();
        // Pool melepas pendengarnya selama koneksi dipakai; tanpa ini, database yang putus di tengah transaksi mematikan proses Node.
        let broken = false;
        const lost = (e: Error) => { broken = true; console.error("PostgreSQL", e.message); };
        c.on("error", lost);
        try {
          await c.query("BEGIN");
          const out = await fn({ query: async (sql, params) => (await c.query(sql, params)).rows });
          await c.query("COMMIT");
          return out;
        } catch (e) {
          await c.query("ROLLBACK").catch(lost);
          throw e;
        } finally {
          c.off("error", lost);
          c.release(broken);
        }
      },
    };
  } else {
    // shortcut: PGlite hanya untuk satu proses server, isi DATABASE_URL begitu ada lebih dari satu instance.
    const { PGlite } = await import("@electric-sql/pglite");
    mkdirSync(DATA_DIR, { recursive: true });
    const lite = await PGlite.create(path.join(DATA_DIR, "pg"), { parsers: { [NUMERIC]: Number, [DATE]: (v: string) => v } });
    exec = (sql) => lite.exec(sql);
    db = {
      query: async <T,>(sql: string, params?: unknown[]) => (await lite.query<T>(sql, params as any[])).rows,
      tx: (fn) => lite.transaction((t) => fn({ query: async <T,>(sql: string, params?: unknown[]) => (await t.query<T>(sql, params as any[])).rows })) as Promise<any>,
    };
  }
  await exec(readFileSync(path.resolve("db/schema.sql"), "utf8"));
  await seed(db);
  await loadConfig(db, DATA_DIR);
  return db;
}

/** Menambah master data yang belum ada; harga yang sudah diubah ops tidak pernah ditimpa. */
async function seed(db: Db) {
  const own = path.resolve("db/seed.json"), real = existsSync(own);
  if (!real) console.warn("db/seed.json tidak ada: produk baru diisi HARGA CONTOH dari db/seed.example.json. Ubah harga di /ops/inventory sebelum menerima pesanan asli.");
  const s = JSON.parse(readFileSync(real ? own : path.resolve("db/seed.example.json"), "utf8"));
  await db.tx(async (t) => {
    for (const m of s.machines) await t.query("INSERT INTO machines VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [m.technique, m.name, m.daily_capacity]);
    for (const p of s.packagings) await t.query("INSERT INTO packagings VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [p.code, p.name, p.hpp]);
    for (const q of s.testimonials ?? [])
      await t.query("INSERT INTO testimonials (id,sku_code,name,role,quote,rating,status) VALUES ($1,$2,$3,$4,$5,$6,'PUBLISHED') ON CONFLICT DO NOTHING", [q.id, q.sku_code, q.name, q.role, q.quote, q.rating]);
    for (const k of s.skus)
      await t.query(
        `INSERT INTO skus (code,model,name,category,description,techniques,sizes,segments,surface,tintable,moq,base_hpp,margin_pct,reject_buffer_pct,print_area_spec,lead_time_days)
         VALUES ($1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) ON CONFLICT (code) DO NOTHING`,
        [k.code, k.name, k.category, k.description, JSON.stringify(k.techniques), JSON.stringify(k.sizes), JSON.stringify(k.segments), k.surface, k.tintable, k.moq, k.base_hpp, k.margin_pct, k.reject_buffer_pct, JSON.stringify(k.print_area_spec), k.lead_time_days],
      );
  });
}

// Disimpan di globalThis supaya hot reload tidak membuka database dua kali.
const g = globalThis as { __djw?: Promise<Db> };
const ready = () =>
  (g.__djw ??= connect().catch((e) => {
    g.__djw = undefined;
    throw e;
  }));

export const query: Tx["query"] = async (sql, params) => (await ready()).query(sql, params);
export const tx: Db["tx"] = async (fn) => (await ready()).tx(fn);
