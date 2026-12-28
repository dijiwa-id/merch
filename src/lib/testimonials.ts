import "server-only";
import { randomUUID } from "node:crypto";
import { query } from "./db.ts";
import { HttpError, int, oneOf, text, uuid } from "./http.ts";

const STATES = ["PENDING", "PUBLISHED", "HIDDEN"] as const;
export type Testimonial = { id: string; order_id: string | null; sku_code: string; name: string; role: string; quote: string; rating: number; status: (typeof STATES)[number]; created_at: Date };

/** Untuk beranda: testimoni asli lebih dulu, contoh hanya mengisi tempat yang masih kosong. */
export const published = () => query<Testimonial & { thumb: string }>("SELECT t.*, COALESCE(s.image, '/thumbs/' || COALESCE(s.model, t.sku_code) || '.webp') AS thumb FROM testimonials t LEFT JOIN skus s ON s.code=t.sku_code WHERE t.status='PUBLISHED' ORDER BY t.order_id IS NULL, t.created_at DESC, t.id LIMIT 3");
export const testimonialOf = async (orderId: string) => (await query<Testimonial>("SELECT * FROM testimonials WHERE order_id=$1", [orderId]))[0];

/** Satu testimoni per pesanan selesai; setiap perubahan diperiksa admin lagi sebelum tampil. */
export async function submitTestimonial(orderId: string, userId: string, b: Record<string, any>) {
  if (b.consent !== "yes") throw new HttpError(400, "Setujui penayangan testimoni dulu.");
  const rows = await query<{ id: string }>(
    `INSERT INTO testimonials (id,order_id,sku_code,name,role,quote,rating)
     SELECT $1, o.id, (SELECT s.code FROM order_items i JOIN skus s ON s.id=i.sku_id WHERE i.order_id=o.id ORDER BY i.position LIMIT 1), $4, $5, $6, $7
     FROM orders o WHERE o.id=$2 AND o.user_id=$3 AND o.status='DONE'
     ON CONFLICT (order_id) DO UPDATE SET name=EXCLUDED.name, role=EXCLUDED.role, quote=EXCLUDED.quote, rating=EXCLUDED.rating, status='PENDING', created_at=NOW()
     RETURNING id`,
    [randomUUID(), uuid(orderId), userId, text(b.name, 80, "Nama", 2), text(b.role ?? "", 80, "Jabatan atau acara"), text(b.quote, 400, "Cerita", 20), int(Number(b.rating), 1, 5, "Nilai")]);
  if (!rows.length) throw new HttpError(409, "Testimoni bisa ditulis setelah pesanan Anda selesai.");
  return { id: rows[0]!.id };
}
export async function setTestimonial(id: string, status: unknown) {
  const rows = await query("UPDATE testimonials SET status=$2 WHERE id=$1 RETURNING id", [uuid(id), oneOf(status, STATES, "Status")]);
  if (!rows.length) throw new HttpError(404, "Testimoni tidak ditemukan.");
}
