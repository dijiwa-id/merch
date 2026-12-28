import { ACCOUNTS, periodOf } from "@/lib/accounts";
import { csv } from "@/lib/csv";
import { route } from "@/lib/http";
import { journal, syncLedger } from "@/lib/ledger";
import { today } from "@/lib/pricing";
import { requirePerm } from "@/lib/session";

export const GET = route(async (req: Request) => {
  await requirePerm("finance");
  await syncLedger();
  const q = Object.fromEntries(new URL(req.url).searchParams), { from, to } = periodOf(q, today()), account = q.account && q.account in ACCOUNTS ? q.account : null;
  return csv(`jurnal-${from}-${to}`, [["Nomor", "Tanggal", "Keterangan", "Kode akun", "Akun", "Debit", "Kredit"],
    ...(await journal(from, to, account, null)).map((r) => [`JU-${String(r.id).padStart(6, "0")}`, r.date, r.memo, r.account, ACCOUNTS[r.account] ?? "", r.debit, r.credit])]);
});
