/** Jawaban n8n: Chat Trigger atau AI Agent mengirim { output }, Respond to Webhook bisa berupa teks, dan simpul terakhir sering terbungkus array. */
export function replyOf(raw: string): string {
  let v: any = raw;
  try { v = JSON.parse(raw); } catch { /* teks biasa */ }
  if (Array.isArray(v)) v = v[0];
  if (v && typeof v === "object") v = [v.output, v.text, v.reply, v.message].find((x) => typeof x === "string") ?? "";
  return typeof v === "string" ? v.trim().slice(0, 4000) : "";
}

export type Piece = { text: string; href?: string; bold?: boolean };
/** Potongan teks yang aman ditampilkan: hanya tautan https dan halaman situs ini yang bisa diklik, sisanya tetap teks. */
export function pieces(s: string): Piece[] {
  const out: Piece[] = []; let at = 0;
  for (const m of s.matchAll(/\[([^\]\n]{1,120})\]\((https:\/\/[^\s)]+|\/(?!\/)[\w/?=&#.-]*)\)|\*\*([^*\n]+)\*\*|https:\/\/[^\s<>"')\]]+[^\s<>"')\].,;:!?]/g)) {
    if (m.index > at) out.push({ text: s.slice(at, m.index) });
    out.push(m[1] ? { text: m[1], href: m[2] } : m[3] ? { text: m[3], bold: true } : { text: m[0], href: m[0] });
    at = m.index + m[0].length;
  }
  if (at < s.length) out.push({ text: s.slice(at) });
  return out;
}
