import { ProductGrid } from "@/components/ProductGrid";
import { DraftBar, SiteFooter, SiteHeader } from "@/components/Site";
import { getContent } from "@/lib/cms";
import { catalog, publicSku } from "@/lib/orders";
import { wantsDraft } from "@/lib/session";

export const metadata = { title: "Katalog" };
export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const draft = await wantsDraft(searchParams), [{ skus }, { catalog: copy }] = await Promise.all([catalog(), getContent(draft)]);
  return (
    <>
      {draft && <DraftBar />}
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-5 pb-24 pt-8 sm:px-8">
        <h1 className="max-w-3xl text-balance font-serif text-5xl font-semibold leading-none sm:text-6xl">{copy.title}</h1>
        <p className="mb-12 mt-4 max-w-lg leading-relaxed text-ink-muted">{copy.text}</p>
        <ProductGrid skus={skus.filter((s) => s.is_active).map(publicSku)} />
      </main>
      <SiteFooter />
    </>
  );
}
