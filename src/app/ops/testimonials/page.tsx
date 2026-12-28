import { TestimonialStatus } from "@/components/actions";
import { Stars } from "@/components/Testimonials";
import { Shell } from "@/components/ui";
import { query } from "@/lib/db";
import { staffPage } from "@/lib/session";
import type { Testimonial } from "@/lib/testimonials";
import { tanggal } from "@/lib/types";

export const metadata = { title: "Testimoni" };
const LABEL = { PENDING: "Menunggu diperiksa", PUBLISHED: "Tampil", HIDDEN: "Disembunyikan" };

export default async function Page() {
  const me = await staffPage("content");
  // shortcut: 200 testimoni terbaru tanpa halaman berikutnya, tambahkan saat daftarnya lebih panjang.
  const rows = await query<Testimonial>("SELECT * FROM testimonials ORDER BY status='PENDING' DESC, created_at DESC, id LIMIT 200");
  return (
    <Shell title="Testimoni" staff={me} meta="Beranda menampilkan 3 yang terbaru. Testimoni asli selalu didahulukan dari contoh.">
      {rows.length === 0 ? <p className="card p-10 text-center text-sm text-ink-muted">Belum ada testimoni.</p> : (
        <ul className="card divide-y divide-sand-200">{rows.map((t) => (
          <li key={t.id} className="flex flex-wrap items-start justify-between gap-5 p-5">
            <div className="min-w-0 max-w-2xl flex-1 basis-80 text-sm">
              <p className="flex flex-wrap items-center gap-3"><Stars n={t.rating} /><strong>{LABEL[t.status]}</strong>{!t.order_id && <span className="text-ink-muted">Contoh</span>}</p>
              <p className="mt-2 break-words leading-relaxed">{t.quote}</p>
              <p className="mt-2 break-words text-ink-muted">{[t.name, t.role, tanggal(new Date(t.created_at).toISOString())].filter(Boolean).join(", ")}{t.order_id && <> · <a className="font-semibold text-amber underline underline-offset-4" href={`/ops/orders/${t.order_id}`}>Pesanan</a></>}</p>
            </div>
            <TestimonialStatus id={t.id} status={t.status} />
          </li>
        ))}</ul>
      )}
    </Shell>
  );
}
