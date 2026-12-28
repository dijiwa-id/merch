import type { Testimonial } from "@/lib/testimonials";

export const Stars = ({ n }: { n: number }) => <span role="img" aria-label={`Nilai ${n} dari 5`} className="tracking-[0.2em] text-amber">{"★".repeat(n)}<span className="text-sand-300">{"★".repeat(5 - n)}</span></span>;

export function Testimonials({ rows, title }: { rows: (Testimonial & { thumb: string })[]; title: string }) {
  if (!rows.length) return null;
  return (
    <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
      <h2 className="max-w-2xl font-serif text-5xl font-semibold leading-none text-balance">{title}</h2>
      <ul className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {rows.map((t) => (
          <li key={t.id} className="flex rounded-[28px] bg-sand-100 p-7">
            <figure className="flex w-full flex-col justify-between gap-8">
              <div>
                <div className="flex items-center justify-between gap-3"><Stars n={t.rating} />{!t.order_id && <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink-muted">Contoh</span>}</div>
                <blockquote className="mt-5 break-words font-serif text-2xl font-medium leading-snug">“{t.quote}”</blockquote>
              </div>
              <figcaption className="flex items-center gap-4 border-t border-sand-300 pt-5">
                <img src={t.thumb} alt="" loading="lazy" className="size-14 shrink-0 rounded-2xl object-cover" />
                <span className="min-w-0 break-words text-sm"><strong className="block">{t.name}</strong><span className="text-ink-muted">{t.role}</span></span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
