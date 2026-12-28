import { Wizard } from "@/components/Wizard";
import { SiteHeader } from "@/components/Site";
import { googleOn } from "@/lib/google";
import { catalog } from "@/lib/orders";
import { addDays, today } from "@/lib/pricing";
import { customerOnly, getUser } from "@/lib/session";
import { SEGMENTS } from "@/lib/types";

export const metadata = { title: "Mulai pesanan" };
export default async function Onboarding({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await customerOnly();
  const q = await searchParams;
  const user = await getUser();
  const { skus } = await catalog();
  const sku = skus.find((s) => s.code === q.sku && s.is_active);
  const num = (v: string | undefined, fallback: number, min: number, max: number) => { const n = Math.round(Number(v)); return n >= min && n <= max ? n : fallback; };
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-8">
        <Wizard pack={q.paket === "1"} saved={user?.profile ?? null} google={user?.google ?? null} verified={!!user?.verified} viaGoogle={googleOn()} min={addDays(today(), 1)} extra={sku ? { code: sku.code, name: sku.name } : null}
          start={{ segment: SEGMENTS.find((s) => s === q.segment) ?? null, budget: num(q.budget, 15_000_000, 500_000, 2_000_000_000), qty: num(q.qty, 200, 24, 20_000), targetDate: addDays(today(), 45) }} />
      </main>
    </>
  );
}
