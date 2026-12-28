import "server-only";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { cfg, cfgSource } from "./config.ts";
import { PACKS, type Pack } from "./credits.ts";
import { query, tx } from "./db.ts";
import { HttpError, uuid } from "./http.ts";
import { notify } from "./notify.ts";
import { move } from "./orders.ts";
import { ppnInside } from "./tax.ts";
import { getTax } from "./taxes.ts";
import type { Profile, Status } from "./types.ts";

type Base = { id: string; gateway_id: string; /** Termasuk PPN. */ amount: number; ppn: number; tax_invoice: string | null; status: string; redirect_url: string | null; created_at: Date; paid_at: Date | null };
export type Payment = Base & { kind: "DP" | "FINAL"; order_id: string };
export type CreditPayment = Base & { kind: "CREDIT"; user_id: string; credits: number };

export const simulated = () => !cfg("MIDTRANS_SERVER_KEY") && cfgSource("MIDTRANS_SERVER_KEY") !== "broken" && (process.env.NODE_ENV !== "production" || process.env.PAYMENT_SIMULATE === "1");
export const payMode = () => (cfg("MIDTRANS_SERVER_KEY") ? (cfg("MIDTRANS_PRODUCTION") === "1" ? "live" : "sandbox") : simulated() ? "simulated" : "off");

const g = globalThis as { __djwPayKey?: string };
const serverKey = () => {
  if (cfg("MIDTRANS_SERVER_KEY")) return cfg("MIDTRANS_SERVER_KEY");
  if (simulated()) return (g.__djwPayKey ??= randomUUID());
  throw new HttpError(503, "Pembayaran belum dikonfigurasi. Hubungi tim dijiwa.merch.");
};

const FLOW = { DP: ["PROOF_LOCKED", "DP_PAID"], FINAL: ["QC_APPROVED", "FINAL_PAID"] } as const satisfies Record<string, [Status, Status]>;

export async function startPayment(orderId: string, origin: string) {
  serverKey();
  const [o] = await query<{ status: Status; total_price: number; ppn: number; order_number: string; contact_name: string; contact_phone: string; contact_email: string | null }>("SELECT status,total_price,ppn,order_number,contact_name,contact_phone,contact_email FROM orders WHERE id=$1", [uuid(orderId)]);
  if (o && (await syncPayments({ orderId }))) return `/orders/${orderId}`;
  const kind = o?.status === "PROOF_LOCKED" ? "DP" : o?.status === "QC_APPROVED" ? "FINAL" : null;
  if (!o || !kind) throw new HttpError(409, "Belum ada tagihan yang bisa dibayar untuk pesanan ini.");
  if (kind === "DP" && (await query("SELECT 1 FROM order_items i JOIN skus s ON s.id=i.sku_id WHERE i.order_id=$1 AND s.deleted_at IS NOT NULL LIMIT 1", [orderId])).length) throw new HttpError(409, "Salah satu produk di pesanan ini sudah tidak tersedia. Hubungi kami untuk pilihan penggantinya.");
  const dp = Math.ceil(o.total_price / 2), dpPpn = Math.round((o.ppn * dp) / o.total_price);

  // Tautan Snap berlaku 22 jam; sesudah itu dibuat tagihan baru.
  await query("UPDATE payments SET status='EXPIRED' WHERE order_id=$1 AND kind=$2 AND status='PENDING' AND created_at < NOW() - INTERVAL '23 hours'", [orderId, kind]);
  const [{ n }] = (await query<{ n: number }>("SELECT COUNT(*)::int AS n FROM payments WHERE order_id=$1 AND kind=$2 AND status='EXPIRED'", [orderId, kind])) as [{ n: number }];
  await query("INSERT INTO payments (id,order_id,kind,gateway_id,amount,ppn) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING",
    [randomUUID(), orderId, kind, `${o.order_number}-${kind}${n ? `-${n + 1}` : ""}`, kind === "DP" ? dp : o.total_price - dp, kind === "DP" ? dpPpn : o.ppn - dpPpn]);
  const [p] = (await query<Payment>("SELECT * FROM payments WHERE order_id=$1 AND kind=$2 AND status IN ('PENDING','PAID')", [orderId, kind])) as [Payment];
  if (p.redirect_url) return p.redirect_url;

  return checkout(p, { customer_details: { first_name: o.contact_name, phone: o.contact_phone, email: o.contact_email ?? undefined }, callbacks: { finish: `${origin}/orders/${orderId}` } });
}

export async function buyCredits({ id: userId, profile: c }: { id: string; profile: Profile | null }, pack: Pack, origin: string) {
  serverKey();
  const id = randomUUID(), { credits, price } = PACKS[pack];
  const [p] = (await query<CreditPayment>("INSERT INTO payments (id,user_id,kind,credits,gateway_id,amount,ppn) VALUES ($1,$2,'CREDIT',$3,$4,$5,$6) RETURNING *", [id, userId, credits, `KREDIT-${id}`, price, ppnInside(price, await getTax())])) as [CreditPayment];
  return checkout(p, { customer_details: c ? { first_name: c.name, phone: c.phone, email: c.email } : undefined, callbacks: { finish: `${origin}/studio/canvas` } });
}

const midtrans = (host: "app" | "api", path: string, init: RequestInit) =>
  fetch(`https://${host}.${cfg("MIDTRANS_PRODUCTION") === "1" ? "" : "sandbox."}midtrans.com/${path}`, {
    ...init, headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: "Basic " + Buffer.from(serverKey() + ":").toString("base64") },
  });

/** Menanyakan tagihan yang masih terbuka ke Midtrans, untuk notifikasi yang terlambat atau hilang. `true` bila ada pesanan yang baru lunas. */
export async function syncPayments(where: { orderId: string } | { userId: string }) {
  if (!cfg("MIDTRANS_SERVER_KEY")) return false;
  const [column, id] = "orderId" in where ? ["order_id", where.orderId] : ["user_id", where.userId];
  const open = await query<Base>(`SELECT * FROM payments WHERE ${column}=$1 AND status='PENDING' AND redirect_url IS NOT NULL AND created_at > NOW() - INTERVAL '2 days' ORDER BY created_at DESC LIMIT 3`, [id]);
  const moved = await Promise.all(open.map(async (p) => {
    try {
      const res = await midtrans("api", `v2/${encodeURIComponent(p.gateway_id)}/status`, { signal: AbortSignal.timeout(4_000), cache: "no-store" });
      const n = (await res.json()) as Record<string, unknown>;
      // 404: pelanggan belum memilih metode bayar.
      if (n.order_id !== p.gateway_id) return false;
      const change = await applyNotification(n);
      if (change) notify(change.orderId, change.status);
      return !!change;
    } catch (e) { console.error("Cek status Midtrans gagal", p.gateway_id, e); return false; }
  }));
  return moved.includes(true);
}

/** Membuat tautan Snap (atau halaman simulasi) untuk satu tagihan. */
async function checkout(p: Base, extra: object) {
  let url = `/pay/${p.id}`;
  if (!simulated()) {
    const res = await midtrans("app", "snap/v1/transactions", {
      method: "POST",
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        transaction_details: { order_id: p.gateway_id, gross_amount: p.amount },
        // Tanpa start_time, hitungan baru mulai saat pelanggan memilih metode, sehingga tagihan lama masih bisa dibayar setelah tagihan baru dibuat.
        expiry: { start_time: new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 19).replace("T", " ") + " +0700", unit: "hours", duration: 22 },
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
    // Pesanan dikunci lebih dulu supaya dua tagihan pesanan yang sama tidak saling menunggu.
    await t.query("SELECT 1 FROM orders WHERE id=(SELECT order_id FROM payments WHERE gateway_id=$1) FOR UPDATE", [s("order_id")]);
    const [p] = await t.query<Payment | CreditPayment>("SELECT * FROM payments WHERE gateway_id=$1 FOR UPDATE", [s("order_id")]);
    if (!p) throw new HttpError(404, "Tagihan tidak ditemukan.");
    if (["PAID", "EXTRA", "REFUNDED"].includes(p.status)) return null;
    if (!paid) {
      // "deny" tidak menutup tagihan: di Snap pelanggan boleh mencoba lagi dengan tagihan yang sama.
      if (["expire", "cancel", "failure"].includes(state)) await t.query("UPDATE payments SET status='EXPIRED' WHERE id=$1", [p.id]);
      return null;
    }
    if (Number(s("gross_amount")) !== p.amount) throw new HttpError(409, "Nominal tidak cocok.");
    const settle = (status: "PAID" | "EXTRA") => t.query("UPDATE payments SET status=$2, paid_at=NOW() WHERE id=$1", [p.id, status]);
    if (p.kind === "CREDIT") {
      await settle("PAID");
      await t.query("UPDATE users SET credits=credits+$2 WHERE id=$1", [p.user_id, p.credits]);
      return null;
    }
    const [from, to] = FLOW[p.kind];
    if (!(await move(t, p.order_id, from, to))) {
      // Uangnya sudah diterima lewat tagihan lain: catat supaya tim mengembalikannya, jangan ditolak diam-diam.
      await settle("EXTRA");
      return null;
    }
    // Tagihan lama yang baru dibayar menggantikan tagihan penggantinya.
    await t.query("UPDATE payments SET status='EXPIRED' WHERE order_id=$1 AND kind=$2 AND status='PENDING' AND id<>$3", [p.order_id, p.kind, p.id]);
    await settle("PAID");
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
