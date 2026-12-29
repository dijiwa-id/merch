import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "@/components/Link";
import { Chat } from "@/components/Chat";
import { Coverflow } from "@/components/Coverflow";
import { HeroStage } from "@/components/HeroStage";
import { Offerings } from "@/components/Offerings";
import { DraftBar, SiteFooter, SiteHeader } from "@/components/Site";
import { Testimonials } from "@/components/Testimonials";
import { getContent } from "@/lib/cms";
import { cfg } from "@/lib/config";
import { addDays, today } from "@/lib/pricing";
import { wantsDraft } from "@/lib/session";
import { published } from "@/lib/testimonials";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getContent();
  return { title: { absolute: seo.title }, description: seo.description };
}

export default async function Home({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const draft = await wantsDraft(searchParams);
  const [c, stories] = await Promise.all([getContent(draft), published()]);
  const { about, steps, cta } = c;
  const blocks: Record<string, React.ReactNode> = {
    about: (
      <section className="mx-auto grid max-w-7xl gap-6 px-5 py-20 sm:px-8 md:grid-cols-12 lg:gap-8 lg:py-28">
        <div className="flex flex-col justify-between gap-6 md:col-span-3">
          <div><h2 className="font-serif text-5xl font-semibold leading-none">{about.title}</h2><p className="mt-4 text-sm leading-relaxed text-ink-muted">{about.text}</p></div>
          <img src={about.image1} alt={about.image1_alt} loading="lazy" className="aspect-square w-full rounded-2xl object-cover" />
        </div>
        <div className="flex flex-col justify-between gap-6 md:col-span-4">
          <img src={about.image2} alt={about.image2_alt} loading="lazy" className="aspect-[4/3] w-full rounded-2xl object-cover" />
          <div className="pb-2"><p className="font-serif text-3xl font-semibold leading-tight">{about.title2}</p><p className="mt-3 text-sm leading-relaxed text-ink-muted">{about.text2}</p></div>
        </div>
        <Link href={about.href} className="group relative min-h-80 overflow-hidden rounded-3xl bg-sand-100 md:col-span-5">
          <img src={about.image3} alt={about.image3_alt} loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105" />
          <span className="absolute right-5 top-5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold shadow-md transition-colors group-hover:bg-ink group-hover:text-white">{about.button}</span>
        </Link>
      </section>
    ),
    offerings: <Offerings copy={c.offerings} />,
    steps: (
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        <h2 className="max-w-2xl font-serif text-5xl font-semibold leading-none text-balance">{steps.title}</h2>
        <ol className="mt-12 grid gap-x-8 gap-y-10 border-t border-ink pt-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.items.map((s, i) => (
            <li key={i}><span className="font-mono text-sm text-amber">{i + 1}</span><h3 className="mt-3 text-lg font-semibold">{s.title}</h3><p className="mt-2 text-sm leading-relaxed text-ink-muted">{s.text}</p></li>
          ))}
        </ol>
      </section>
    ),
    cta: (
      <div className="p-2.5">
        <section className="relative isolate flex min-h-96 flex-col justify-between gap-10 overflow-hidden rounded-3xl bg-ink p-7 text-white sm:rounded-[32px] sm:p-14">
          <img src={cta.image} alt="" loading="lazy" className="-z-10 max-w-none object-cover object-right max-xl:-mx-7 max-xl:-mt-7 max-xl:aspect-[1.95] max-xl:w-[calc(100%+3.5rem)] sm:max-xl:-mx-14 sm:max-xl:-mt-14 sm:max-xl:w-[calc(100%+7rem)] xl:absolute xl:inset-0 xl:size-full" />
          <h2 className="max-w-lg font-serif text-4xl font-semibold leading-[1.02] text-balance sm:text-[2.75rem]">{cta.title}</h2>
          <Link href={cta.href} className="btn self-start !bg-white !px-7 !text-ink hover:!bg-sand-200">{cta.button}</Link>
        </section>
      </div>
    ),
    testimonials: <Testimonials rows={stories} title={c.testimonials.title} />,
    gallery: <Coverflow copy={c.gallery} />,
  };
  return (
    <div className="bg-white">
      {draft && <DraftBar />}
      <div className="p-2.5"><HeroStage autoplay copy={c.hero} targetDate={addDays(today(), 45)}><SiteHeader light draft={draft} /></HeroStage></div>
      {c.layout.blocks.map((b) => b.show && <Fragment key={b.id}>{blocks[b.id]}</Fragment>)}
      <SiteFooter draft={draft} />
      <Chat on={!!cfg("N8N_CHAT_URL")} email={c.footer.email} />
    </div>
  );
}
