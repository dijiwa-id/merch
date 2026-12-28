import { SkuRow } from "@/components/actions";
import { ADMIN_NAV, Shell } from "@/components/ui";
import { catalog } from "@/lib/orders";
import { adminPage } from "@/lib/session";

export const metadata = { title: "HPP & margin" };
export default async function Pricing() {
  await adminPage();
  const { skus } = await catalog();
  return (
    <Shell title="HPP & margin" nav={ADMIN_NAV} meta="Perubahan berlaku untuk pesanan yang belum dikunci. Margin tidak bisa di bawah 30%.">
      <div className="card overflow-x-auto"><table className="w-full text-sm">
        <thead className="border-b border-sand-200 bg-sand-50"><tr>{["Produk", "HPP dasar (Rp)", "Margin (%)", "Buffer reject (%)", "MOQ", "Aktif", ""].map((h, i) => <th key={i} className="th">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-sand-200">{skus.map(({ id, name, base_hpp, margin_pct, reject_buffer_pct, moq, is_active }) => <SkuRow key={id} sku={{ id, name, base_hpp, margin_pct, reject_buffer_pct, moq, is_active }} />)}</tbody>
      </table></div>
    </Shell>
  );
}
