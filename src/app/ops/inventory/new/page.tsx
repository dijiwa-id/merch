import Link from "@/components/Link";
import { Shell } from "@/components/ui";
import { catalog } from "@/lib/orders";
import { staffPage } from "@/lib/session";
import { thumbOf } from "@/lib/types";

export const metadata = { title: "Tambah produk" };
export default async function NewProduct() {
  const me = await staffPage("inventory:edit"), { skus } = await catalog();
  // Satu contoh per bentuk 3D: produk pertama yang memakainya.
  const shapes = skus.filter((s, n) => !s.deleted_at && !s.model_file && skus.findIndex((x) => x.model === s.model && !x.deleted_at && !x.model_file) === n);
  return (
    <Shell title="Tambah produk" staff={me} meta={<Link href="/ops/inventory" className="font-semibold text-amber underline underline-offset-4">Inventory</Link>}>
      <p className="mb-5 max-w-2xl text-sm text-ink-muted">Pilih bentuk yang paling mirip. Studio memakai bentuk ini untuk pratinjau dan berkas cetak; model 3D sendiri bisa diunggah di langkah berikutnya.</p>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">{shapes.map((s) => (
        <li key={s.id}><Link href={`/ops/inventory/${s.id}?new=1`} className="card block overflow-hidden transition-shadow hover:shadow-lg"><img src={thumbOf(s)} alt="" loading="lazy" className="aspect-square w-full bg-sand-100 object-cover" /><span className="block p-4 text-sm font-semibold">{s.name}<span className="block text-xs font-normal text-ink-muted">{s.print_area_spec.width_mm} x {s.print_area_spec.height_mm} mm</span></span></Link></li>))}</ul>
    </Shell>
  );
}
