import { headers } from "next/headers";
import { CopyText, ServiceCard } from "@/components/admin";
import { Notice, Shell } from "@/components/ui";
import { query } from "@/lib/db";
import { CALLBACK } from "@/lib/config";
import { payMode } from "@/lib/payments";
import { serviceViews, systemChecks } from "@/lib/services";
import { staffPage } from "@/lib/session";
import { tanggal } from "@/lib/types";

export const metadata = { title: "Layanan" };
const MODE = { live: "Produksi, menerima uang asli", sandbox: "Sandbox, uang tidak benar-benar masuk", simulated: "Simulasi: pesanan bisa ditandai lunas tanpa uang masuk", off: "Belum aktif, pelanggan belum bisa membayar" };
const TONE = { ok: "bg-ok", warn: "bg-amber", bad: "bg-bad" }, WORD = { ok: "Baik", warn: "Perlu perhatian", bad: "Bermasalah" };

export default async function Services() {
  const me = await staffPage("services");
  const [checks, images, [paid], h, [akun]] = await Promise.all([
    systemChecks(),
    query<{ model: string; n: number }>("SELECT model, COUNT(*)::int AS n FROM ai_images WHERE created_at > NOW() - INTERVAL '30 days' GROUP BY model"),
    query<{ at: Date | null }>("SELECT MAX(paid_at) AS at FROM payments"), headers(),
    query<{ n: number; all: number }>("SELECT COUNT(google_sub)::int AS n, COUNT(*)::int AS all FROM users WHERE password_hash IS NOT NULL"),
  ]);
  const views = serviceViews(), mode = payMode(), groups = [...new Set(views.map((v) => v.group))];
  const site = process.env.SITE_URL && URL.canParse(process.env.SITE_URL) ? new URL(process.env.SITE_URL).origin : `http://${h.get("host")}`;
  const usage = (id: string) => (id === "google" ? `${akun!.n} dari ${akun!.all} akun pelanggan terverifikasi.` : id === "midtrans" ? `${MODE[mode]}. ${paid?.at ? `Pembayaran terakhir ${tanggal(new Date(paid.at).toISOString())}.` : "Belum ada pembayaran."}` : images.find((i) => i.model === id) ? `${images.find((i) => i.model === id)!.n} gambar dalam 30 hari.` : null);
  return (
    <Shell title="Layanan" staff={me} meta="Semua sambungan ke luar dan kesehatan sistem di satu tempat. Perubahan langsung berlaku.">
      <dl className="mb-6 grid gap-4 sm:grid-cols-3">{[["Layanan tersambung", `${views.filter((v) => v.on).length} dari ${views.length}`], ["Mode pembayaran", { live: "Produksi", sandbox: "Sandbox", simulated: "Simulasi", off: "Belum aktif" }[mode]], ["Sistem", checks.some((c) => c.state === "bad") ? "Bermasalah" : checks.some((c) => c.state === "warn") ? "Perlu perhatian" : "Baik"]].map(([k, v]) => <div key={k} className="card !rounded-3xl p-5"><dt className="text-sm text-ink-muted">{k}</dt><dd className="mt-1 font-serif text-3xl font-semibold lining-nums">{v}</dd></div>)}</dl>
      {!process.env.ADMIN_PASSWORD && <div className="mb-6"><Notice tone="warn">Siapa pun yang tahu kata sandi ops bisa mengganti kunci pembayaran di sini. Pisahkan dulu dengan mengisi ADMIN_PASSWORD di berkas .env server.</Notice></div>}
      {groups.map((g) => (
        <section key={g} className="mb-8"><h2 className="mb-3 font-serif text-2xl font-semibold">{g}</h2>
          <ul className="grid items-start gap-4 xl:grid-cols-2">{views.filter((v) => v.group === g).map((v) => (
            <li key={v.id}><ServiceCard s={v} usage={usage(v.id)}>
              {v.id === "midtrans" && <div className="rounded-2xl bg-sand-100 p-4 text-sm"><p className="font-semibold">Payment Notification URL</p><p className="mt-1 text-ink-muted">Tempel di dashboard Midtrans, Settings, Payment, supaya pesanan lunas otomatis.</p><CopyText value={`${site}/api/v1/webhooks/payment`} /></div>}
              {v.id === "chatbot" && <div className="rounded-2xl bg-sand-100 p-4 text-sm leading-relaxed"><p className="font-semibold">Isi pesan ke n8n</p><p className="mt-1 text-ink-muted"><code>chatInput</code> berisi pertanyaan dan <code>sessionId</code> menandai percakapan, untuk memori AI Agent. Balas dengan <code>output</code>. Untuk harga terbaru, AI bisa memanggil alamat ini (POST: segment, budget, qty, targetDate):</p><CopyText value={`${site}/api/v1/budget/allocate`} /></div>}
              {v.id === "google" && <div className="rounded-2xl bg-sand-100 p-4 text-sm"><p className="font-semibold">Authorized redirect URI</p><p className="mt-1 text-ink-muted">Tempel persis di klien Google. Google hanya menerima alamat https, kecuali localhost.</p><CopyText value={`${site}${CALLBACK}`} /></div>}
            </ServiceCard></li>
          ))}</ul></section>
      ))}
      <section><h2 className="mb-3 font-serif text-2xl font-semibold">Sistem</h2>
        <ul className="card divide-y divide-sand-200">{checks.map((c) => <li key={c.name} className="flex flex-col gap-1 p-5 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-6"><span className="flex shrink-0 items-center gap-2.5 font-semibold"><span aria-hidden className={`size-2.5 rounded-full ${TONE[c.state]}`} />{c.name}<span className="sr-only">: {WORD[c.state]}</span></span><span className="text-ink-muted sm:text-right">{c.note}</span></li>)}</ul></section>
    </Shell>
  );
}
