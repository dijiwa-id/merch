import { csv } from "@/lib/csv";
import { route } from "@/lib/http";
import { today } from "@/lib/pricing";
import { requirePerm } from "@/lib/session";
import { NO_TAX, baseOf } from "@/lib/tax";
import { taxInvoices } from "@/lib/taxes";

export const GET = route(async (req: Request) => {
  await requirePerm("finance");
  const q = new URL(req.url).searchParams.get("year") ?? "", year = /^20\d\d$/.test(q) ? q : today().slice(0, 4);
  return csv(`ppn-keluaran-${year}`, [["Tanggal", "Invoice", "Pembeli", "NPWP/NIK", "Harga sebelum PPN", "DPP nilai lain", "PPN", "Nomor faktur pajak", "Keterangan"],
    ...(await taxInvoices(year)).map((p) => [p.day, `INV-${p.gateway_id}`, p.name ?? "", p.npwp ?? "", p.amount - p.ppn, baseOf(p.amount - p.ppn, p.tax ?? NO_TAX), p.ppn, p.tax_invoice ?? "", p.cancelled ? "Pesanan dibatalkan" : ""])]);
});
