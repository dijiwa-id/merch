import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HeroStage } from "@/components/HeroStage";
import { ProductGrid } from "@/components/ProductGrid";
import { DraftBar, SiteFooter, SiteHeader } from "@/components/Site";
import { getContent } from "@/lib/cms";
import { catalog, publicSku } from "@/lib/orders";
import { addDays, today } from "@/lib/pricing";
import { wantsDraft } from "@/lib/session";
import { SEGMENTS } from "@/lib/types";

const parse = (s: string) => SEGMENTS.find((x) => x.toLowerCase() === s);
type Props = { params: Promise<{ segment: string }>; searchParams: Promise<{ preview?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = parse((await params).segment);
  return { title: s && (await getContent()).segments[s].title };
}
export default async function SegmentPage({ params, searchParams }: Props) {
  const segment = parse((await params).segment) ?? notFound();
  const draft = await wantsDraft(searchParams), [{ skus }, copy] = await Promise.all([catalog(), getContent(draft)]);
  const { headline, intro, title, points } = copy.segments[segment];
  const fit = skus.filter((s) => s.is_active && s.segments[segment] >= 2).sort((a, b) => b.segments[segment] - a.segments[segment]);
  return (
    <div className="bg-white">
      {draft && <DraftBar />}
      <div className="p-2.5"><HeroStage copy={{ ...copy.hero, quote: headline, author: "", text: intro }} targetDate={addDays(today(), 45)} initial={segment}><SiteHeader light /></HeroStage></div>
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <h2 className="font-serif text-5xl font-semibold leading-none">{title}</h2>
        <dl className="mt-10 grid gap-8 border-t border-ink pt-6 md:grid-cols-3">{points.map((p, i) => <div key={i}><dt className="text-lg font-semibold">{p.title}</dt><dd className="mt-2 text-sm leading-relaxed text-ink-muted">{p.text}</dd></div>)}</dl>
        <div className="mt-16"><ProductGrid skus={fit.map(publicSku)} segment={segment} /></div>
      </section>
      <SiteFooter />
    </div>
  );
}
