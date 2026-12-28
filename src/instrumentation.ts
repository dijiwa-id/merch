/** Membuka database sebelum permintaan pertama, supaya kunci layanan dari /ops/services sudah siap untuk webhook. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { query } = await import("./lib/db.ts");
  await query("SELECT 1").catch((e) => console.error("Database belum bisa dibuka", e));
}
