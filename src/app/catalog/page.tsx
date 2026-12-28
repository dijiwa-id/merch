import { ProductGrid } from "@/components/ProductGrid";
import { SiteFooter, SiteHeader } from "@/components/Site";
import { catalog, publicSku } from "@/lib/orders";

export const metadata = { title: "Katalog" };
export default async function CatalogPage() {
  const { skus } = await catalog();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-5 pb-24 pt-8 sm:px-8">
        <h1 className="font-serif text-6xl font-semibold leading-none">Katalog</h1>
        <p className="mb-12 mt-4 max-w-lg leading-relaxed text-ink-muted">Pilih satu produk untuk melihat paket yang memuatnya, sesuai budget Anda.</p>
        <ProductGrid skus={skus.filter((s) => s.is_active).map(publicSku)} />
      </main>
      <SiteFooter />
    </>
  );
}
