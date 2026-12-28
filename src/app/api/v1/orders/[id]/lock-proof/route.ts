import { getContent, termsVersion } from "@/lib/cms";
import { STATEMENTS } from "@/lib/content";
import { saveImage } from "@/lib/files";
import { form, HttpError, phone, route, text, uuid } from "@/lib/http";
import { getOrder, lockProof } from "@/lib/orders";
import { notify } from "@/lib/notify";
import { limit, requireUser } from "@/lib/session";
import { mapPoint, shipping } from "@/lib/shipping";
import { npwp } from "@/lib/taxes";
import { isEditable } from "@/lib/types";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const id = uuid((await params).id);
  const order = await getOrder(id);
  if (order.user_id !== user.id) throw new HttpError(404, "Pesanan tidak ditemukan.");
  if (!isEditable(order.status)) throw new HttpError(409, "Final Proof sudah dikunci.");
  await limit("unggah", 100);
  const f = await form(req);
  if (STATEMENTS.some((s) => f.get(s.name) !== "yes")) throw new HttpError(400, "Setujui semua pernyataan dulu.");
  const content = await getContent(), { documents: { terms }, legal } = content, version = termsVersion(content);
  if (f.get("version") !== version) throw new HttpError(409, "Ketentuan baru saja diperbarui. Muat ulang halaman, lalu baca dan setujui lagi.");
  const ship = { ...shipping(Object.fromEntries(f)), map: (await mapPoint(f.get("map"))).url };
  const contact = { name: text(f.get("name"), 120, "Nama", 2), phone: phone(f.get("phone")), ship, npwp: npwp(f.get("npwp")) };
  const files = [];
  for (const it of order.items) {
    const print = await saveImage(f.get(`print-${it.id}`), 25);
    const a = it.sku.print_area_spec;
    const px = (mm: number) => ((mm + 2 * a.bleed_mm) / 25.4) * a.min_dpi;
    if (Math.abs(print.width - px(a.width_mm)) > 2 || Math.abs(print.height - px(a.height_mm)) > 2) throw new HttpError(400, `Berkas cetak ${it.sku.name} tidak sesuai ukuran area cetak.`);
    files.push({ itemId: it.id, print: print.id, mockup: (await saveImage(f.get(`mockup-${it.id}`), 8)).id });
  }
  await lockProof(id, user.id, { rev: Number(f.get("rev")), total: Number(f.get("total")), contact, files, terms: { by: user.profile?.name || contact.name, version, items: terms, legal, statements: STATEMENTS.map((s) => s.text) } });
  notify(id, "PROOF_LOCKED");
});
