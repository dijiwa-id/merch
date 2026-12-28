import { Shell, opsNav } from "@/components/ui";
import { query } from "@/lib/db";
import { catalog, opsOrders } from "@/lib/orders";
import { opsPage } from "@/lib/session";
import { STATUS_LABEL, tanggal } from "@/lib/types";

export const metadata = { title: "Antrean mesin" };
export default async function Queue() {
  const role = await opsPage();
  const [machines, { capacity }, orders] = await Promise.all([query<{ technique: string; name: string; daily_capacity: number }>("SELECT * FROM machines ORDER BY name"), catalog(), opsOrders(["DP_PAID", "PREFLIGHT", "PRODUCTION"])]);
  return (
    <Shell title="Antrean mesin" nav={opsNav(role)} meta="Diurutkan dari tanggal acara terdekat.">
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {machines.map((m) => {
          const days = capacity[m.technique]!.backlog / m.daily_capacity;
          const jobs = orders.flatMap((o) => o.items.map((i, n) => ({ o, i, units: o.units[n] }))).filter((j) => j.i.technique === m.technique);
          return (
            <section key={m.technique} className="card !rounded-3xl p-5">
              <div className="flex items-baseline justify-between gap-3"><h2 className="font-semibold">{m.name}</h2><span className="font-mono text-sm text-ink-muted">{m.daily_capacity}/hari</span></div>
              <p className={`mt-1 text-sm ${days > 7 ? "text-bad" : "text-ink-muted"}`}>{days ? `Antrean ${days.toLocaleString("id-ID", { maximumFractionDigits: 1 })} hari` : "Kosong"}</p>
              <ul className="mt-4 divide-y divide-sand-200 text-sm">{jobs.map(({ o, i, units }) => <li key={i.id} className="py-3"><span className="font-mono font-semibold">{o.order_number}</span> {i.sku.name}, {units} pcs<span className="block text-xs text-ink-soft">{STATUS_LABEL[o.status]}, tiba sebelum {tanggal(o.target_date)}</span></li>)}</ul>
            </section>
          );
        })}
      </div>
    </Shell>
  );
}
