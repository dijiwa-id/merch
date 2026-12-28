import { Studio } from "@/components/Studio";
import { Shell } from "@/components/ui";
import { aiEnabled } from "@/lib/creative";
import { query } from "@/lib/db";
import { aiImages, imageModels } from "@/lib/imagine";
import { studioOrder } from "@/lib/latest";
import { catalog, orderView, publicSku } from "@/lib/orders";

export const metadata = { title: "Studio 3D" };
export default async function StudioPage({ params }: { params: Promise<{ id?: string[] }> }) {
  const { user, order } = await studioOrder((await params).id, "canvas");
  const { skus, packagings } = await catalog();
  const kits = await query<any>("SELECT k.id,k.name,k.ink,k.accent,k.font, CASE WHEN f.id IS NULL THEN NULL ELSE json_build_object('id',f.id,'width',f.width,'height',f.height) END AS logo FROM brand_kits k LEFT JOIN files f ON f.id=k.logo_id WHERE k.user_id=$1 ORDER BY k.created_at DESC", [user.id]);
  // Tanpa kunci API, panel hanya tampil saat pengembangan.
  const models = imageModels(), offer = models.length > 0 || process.env.NODE_ENV !== "production";
  const [paid] = await query("SELECT 1 FROM payments WHERE user_id=$1 AND kind='CREDIT' AND status='PAID' LIMIT 1", [user.id]);
  return (
    <Shell user={user} title="Studio 3D" credits={offer || aiEnabled() ? user.credits : null} meta={<>Pesanan <span className="font-mono text-ink">{order.order_number}</span></>}>
      <Studio initial={await orderView(order.id)} skus={skus.filter((s) => s.is_active).map(publicSku)} packagings={packagings.map(({ code, name }) => ({ code, name }))} kits={kits} ai={aiEnabled()} credits={user.credits} aiImage={offer ? { paid: !!paid, models, images: await aiImages(user.id) } : null} />
    </Shell>
  );
}
