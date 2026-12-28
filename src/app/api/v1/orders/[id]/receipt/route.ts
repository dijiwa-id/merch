import { RECEIPT } from "@/lib/content";
import { saveImage } from "@/lib/files";
import { HttpError, form, route, text } from "@/lib/http";
import { notify } from "@/lib/notify";
import { confirmReceipt, openReceipt } from "@/lib/orders";
import { limit, requireUser } from "@/lib/session";

/** Pemesan menyatakan barang diterima dengan baik, disertai foto. */
export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params, user = await requireUser();
  await limit("unggah", 100);
  // Diperiksa sebelum foto disimpan, lalu sekali lagi di dalam transaksi.
  await openReceipt(id, user.id);
  const f = await form(req);
  if (RECEIPT.some((s) => f.get(s.name) !== "yes")) throw new HttpError(400, "Centang semua pernyataan penerimaan dulu.");
  const by = text(f.get("name"), 80, "Nama penerima", 2), note = text(f.get("note") ?? "", 300, "Catatan");
  const files = f.getAll("photos").filter((p) => p instanceof File && p.size);
  if (!files.length || files.length > 3) throw new HttpError(400, "Lampirkan 1 sampai 3 foto barang yang diterima.");
  const photos: string[] = [];
  for (const p of files) photos.push((await saveImage(p, 10)).id);
  if (await confirmReceipt(id, user.id, { by, note, photos, statements: RECEIPT.map((s) => s.text) })) notify(id, "DONE");
  return { status: "DONE" };
});
