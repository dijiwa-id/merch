import Link from "@/components/Link";
import { TECHNIQUE_LABEL, thumbOf, type PublicSku, type Segment } from "@/lib/types";

export const ProductGrid = ({ skus, segment }: { skus: PublicSku[]; segment?: Segment }) => (
  <ul className="grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
    {skus.map((s) => (
      <li key={s.id}>
        <Link href={`/onboarding?${new URLSearchParams({ sku: s.code, ...(segment && { segment }) })}`} className="group block">
          <span className="block overflow-hidden rounded-3xl bg-sand-100"><img src={thumbOf(s)} alt={s.name} loading="lazy" width={800} height={800} className="aspect-square w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" /></span>
          <span className="mt-4 flex items-baseline justify-between gap-3"><span className="font-serif text-2xl font-semibold leading-tight">{s.name}</span><span className="shrink-0 font-mono text-sm text-ink-muted">{s.soldOut ? "Stok habis" : `min. ${s.moq}`}</span></span>
          <span className="mt-1 block text-sm leading-relaxed text-ink-muted">{s.description}</span>
          <span className="mt-2 block text-sm font-semibold text-amber">{s.techniques.map((t) => TECHNIQUE_LABEL[t]).join(", ")}</span>
        </Link>
      </li>
    ))}
  </ul>
);
