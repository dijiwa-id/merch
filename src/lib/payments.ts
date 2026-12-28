import "server-only";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { PACKS, type Pack } from "./credits.ts";
import { query, tx } from "./db.ts";
import { HttpError, uuid } from "./http.ts";
import { move } from "./orders.ts";
import type { Profile, Status } from "./types.ts";

type Base = { id: string; gateway_id: string; amount: number; status: string; redirect_url: string | null; created_at: Date; paid_at: Date | null };
export type Payment = Base & { kind: "DP" | "FINAL"; order_id: string };
export type CreditPayment = Base & { kind: "CREDIT"; user_id: string; credits: number };

export const simulated = () => !process.env.MIDTRANS_SERVER_KEY && (process.env.NODE_ENV !== "production" || process.env.PAYMENT_SIMULATE === "1");

const g = globalThis as { __djwPayKey?: string };
const serverKey = () => {
  if (process.env.MIDTRANS_SERVER_KEY) return process.env.MIDTRANS_SERVER_KEY;
  if (simulated()) return (g.__djwPayKey ??= randomUUID());
  throw new HttpError(503, "Pembayaran belum dikonfigurasi. Hubungi tim dijiwa.merch.");
};

const FLOW = { DP: ["PROOF_LOCKED", "DP_PAID"], FINAL: ["QC_APPROVED", "FINAL_PAID"] } as const satisfies Record<string, [Status, Status]>;

export async function startPayment(orderId: string, origin: string) {
  serverKey();
  const [o] = await query<{ status: Status; total_price: number; order_number: string; contact_name: string; contact_phone: string; contact_email: string | null }>("SELECT status,total_price,order_number,contact_name,contact_phone,contact_email FROM orders WHERE id=$1", [uuid(orderId)]);
  const kind = o?.status === "PROOF_LOCKED" ? "DP" : o?.status === "QC_APPROVED" ? "FINAL" : null;
  if (!o || !kind) throw new HttpError(409, "Belum ada tagihan yang bisa dibayar untuk pesanan ini.");
  const dp = Math.ceil(o.total_price / 2);

  // Tautan Snap berlaku 22 jam; sesudah itu dibuat tagihan baru.
  await query("UPDATE payments SET status='EXPIRED' WHERE order_id=$1 AND kind=$2 AND status='PENDING' AND created_at < NOW() - INTERVAL '23 hours'", [orderId, kind]);
  const [{ n }] = (await query<{ n: number }>("SELECT COUNT(*)::int AS n FROM payments WHERE order_id=$1 AND kind=$2 AND status='EXPIRED'", [orderId, kind])) as [{ n: number }];
  await query("INSERT INTO payments (id,order_id,kind,gateway_id,amount) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",
    [randomUUID(), orderId, kind, `${o.order_number}-${kind}${n ? `-${n + 1}` : ""}`, kind === "DP" ? dp : o.total_price - dp]);
  const [p] = (await query<Payment>("SELECT * FROM payments WHERE order_id=$1 AND kind=$2 AND status<>'EXPIRED'", [orderId, kind])) as [Payment];
  if (p.redirect_url) return p.redirect_url;

  return checkout(p, { customer_details: { first_name: o.contact_name, phone: o.contact_phone, email: o.contact_email ?? undefined }, callbacks: { finish: `${origin}/orders/${orderId}` } });
}

export async function buyCredits({ id: userId, profile: c }: { id: string; profile: Profile | null }, pack: Pack, origin: string) {
  serverKey();
  const id = randomUUID(), { credits, price } = PACKS[pack];
  const [p] = (await query<CreditPayment>("INSERT INTO payments (id,user_id,kind,credits,gateway_id,amount) VALUES ($1,$2,'CREDIT',$3,$4,$5) RETURNING *", [id, userId, credits, `KREDIT-${id}`, price])) as [CreditPayment];
  return checkout(p, { customer_details: c ? { first_name: c.name, phone: c.phone, email: c.email } : undefined, callbacks: { finish: `${origin}/studio/canvas` } });
}

/** Membuat tautan Snap (atau halaman simulasi) untuk satu tagihan. */
async function checkout(p: Base, extra: object) {
  let url = `/pay/${p.id}`;
  if (!simulated()) {
    const res = await fetch(`https://app.${process.env.MIDTRANS_PRODUCTION === "1" ? "" : "sandbox."}midtrans.com/snap/v1/transactions`, {
      method: "POST",
      signal: AbortSignal.timeout(15_000),
      headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: "Basic " + Buffer.from(serverKey() + ":").toString("base64") },
      body: JSON.stringify({
        transaction_details: { order_id: p.gateway_id, gross_amount: p.amount },
        expiry: { unit: "hours", duration: 22 },
        ...extra,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { redirect_url?: string };
    if (!res.ok || !data.redirect_url) {
      console.error("Midtrans", res.status, data);
      throw new HttpError(502, "Gerbang pembayaran sedang bermasalah. Coba lagi beberapa menit lagi.");
    }
    url = data.redirect_url;
  }
  await query("UPDATE payments SET redirect_url=$2 WHERE id=$1", [p.id, url]);
  return url;
}

const signature = (orderId: string, code: string, amount: string) => createHash("sha512").update(orderId + code + amount + serverKey()).digest("hex");

/** Notifikasi Midtrans. Aman diterima berulang; mengembalikan pesanan yang statusnya baru berubah. */
export async function applyNotification(n: Record<string, unknown>) {
  const s = (k: string) => (typeof n[k] === "string" ? (n[k] as string) : "");
  const given = Buffer.from(s("signature_key"));
  const want = Buffer.from(signature(s("order_id"), s("status_code"), s("gross_amount")));
  if (given.length !== want.length || !timingSafeEqual(given, want)) throw new HttpError(403, "Tanda tangan tidak valid.");

  const state = s("transaction_status");
  const paid = state === "settlement" || (state === "capture" && s("fraud_status") === "accept");
  return tx(async (t) => {
    const [p] = await t.query<Payment | CreditPayment>("SELECT * FROM payments WHERE gateway_id=$1 FOR UPDATE", [s("order_id")]);
    if (!p) throw new HttpError(404, "Tagihan tidak ditemukan.");
    if (p.status === "PAID") return null;
    if (!paid) {
      if (["expire", "cancel", "deny", "failure"].includes(state)) await t.query("UPDATE payments SET status='EXPIRED' WHERE id=$1", [p.id]);
      return null;
    }
    if (Number(s("gross_amount")) !== p.amount) throw new HttpError(409, "Nominal tidak cocok.");
    await t.query("UPDATE payments SET status='PAID', paid_at=NOW() WHERE id=$1", [p.id]);
    if (p.kind === "CREDIT") {
      await t.query("UPDATE users SET credits=credits+$2 WHERE id=$1", [p.user_id, p.credits]);
      return null;
    }
    const [from, to] = FLOW[p.kind];
    if (!(await move(t, p.order_id, from, to))) throw new HttpError(409, "Status pesanan tidak sesuai dengan tagihan.");
    return { orderId: p.order_id, status: to };
  });
}

export async function simulatePaid(paymentId: string) {
  if (!simulated()) throw new HttpError(404, "Tidak ditemukan.");
  const [p] = await query<Payment | CreditPayment>("SELECT * FROM payments WHERE id=$1", [uuid(paymentId)]);
  if (!p) throw new HttpError(404, "Tagihan tidak ditemukan.");
  const gross_amount = p.amount.toFixed(2);
  const change = await applyNotification({ order_id: p.gateway_id, status_code: "200", gross_amount, transaction_status: "settlement", signature_key: signature(p.gateway_id, "200", gross_amount) });
  return { url: p.kind === "CREDIT" ? "/studio/canvas" : `/orders/${p.order_id}`, change };
}
