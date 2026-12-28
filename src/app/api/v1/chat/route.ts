import { replyOf } from "@/lib/chat";
import { cfg } from "@/lib/config";
import { HttpError, body, origin, route, text } from "@/lib/http";
import { limit } from "@/lib/session";

/** Perantara ke n8n: alamat webhook tidak pernah sampai ke browser, dan tidak ada data akun yang ikut terkirim. */
export const POST = route(async (req: Request) => {
  const url = cfg("N8N_CHAT_URL"), b = await body(req);
  if (!url) throw new HttpError(503, "Asisten belum aktif. Tulis ke email kami di bagian bawah halaman.");
  const chatInput = text(b.text, 500, "Pesan", 1);
  if (typeof b.session !== "string" || !/^[0-9a-f]{32}$/.test(b.session)) throw new HttpError(400, "Sesi percakapan tidak valid.");
  await limit("chat", 40, 400); // tiap pesan memakai kuota AI
  const reply = await fetch(url, { method: "POST", cache: "no-store", signal: AbortSignal.timeout(45_000), headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "sendMessage", sessionId: b.session, chatInput, metadata: { site: origin(req) } }) })
    .then(async (r) => { if (!r.ok) throw new Error(`n8n ${r.status}`); return replyOf(await r.text()); })
    .catch((e) => { console.error("Chatbot gagal", (e as Error).message); return ""; });
  if (!reply) throw new HttpError(502, "Asisten sedang tidak bisa menjawab. Coba lagi sebentar.");
  return { reply };
});
