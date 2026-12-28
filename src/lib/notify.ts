import "server-only";
import { after } from "next/server";
import { cfg } from "./config.ts";
import { query } from "./db.ts";
import type { Status } from "./types.ts";

/** Mengirim perubahan status ke n8n setelah respons selesai; kegagalan notifikasi tidak pernah menggagalkan pesanan. */
export function notify(orderId: string, status: Status) {
  const url = cfg("N8N_WEBHOOK_URL");
  if (!url) return;
  after(async () => {
    try {
      const [o] = await query("SELECT order_number, contact_name, contact_phone, contact_email, target_date, tracking_number FROM orders WHERE id=$1", [orderId]);
      const res = await fetch(url, { method: "POST", signal: AbortSignal.timeout(10_000), headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: "order.status", orderId, status, ...o }) });
      if (!res.ok) throw new Error(`n8n ${res.status}`);
    } catch (e) {
      console.error("Notifikasi gagal", orderId, status, e);
    }
  });
}
