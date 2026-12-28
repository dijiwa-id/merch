import { OPS_NEXT, type OpsOrder } from "@/lib/orders";
import { PASS_SCORE } from "@/lib/preflight";
import { TECHNIQUE_LABEL, tanggal } from "@/lib/types";
import { can, stepPerm, type Staff } from "@/lib/roles";
import { Advance } from "./actions";
import { Badge } from "./ui";

const Job = ({ o, me }: { o: OpsOrder; me: Staff }) => (
  <article className="card grid gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_320px]">
    <div>
      <div className="flex flex-wrap items-center gap-3"><h2 className="font-mono text-lg font-semibold">{o.order_number}</h2><Badge status={o.status} /><span className="text-sm text-ink-muted">Tiba sebelum {tanggal(o.target_date)}</span></div>
      <ul className="mt-4 space-y-4">
        {o.items.map((i, n) => {
          const p = o.proofs.find((x) => x.item_id === i.id);
          return (
            <li key={i.id} className="flex gap-4">
              {p && <img src={p.mockup_url} alt="" className="size-24 shrink-0 rounded-2xl bg-sand-100 object-contain" />}
              <div className="text-sm">
                <p className="font-semibold">{i.sku.name}, {i.size}</p>
                <p className="text-ink-muted">{TECHNIQUE_LABEL[i.technique]}. Produksi {o.units[n]} pcs untuk {o.qty} pesanan. {i.sku.tintable && <>Warna <span className="font-mono">{i.design.productColor}</span></>}</p>
                {p && <p className="mt-1"><span className={p.qa_score >= PASS_SCORE ? "font-semibold text-ok" : "font-semibold text-bad"}>QA {p.qa_score}/100</span>{" "}<a href={p.print_file_url} download={`${o.order_number}-${i.sku.code}.png`} className="ml-2 font-semibold text-amber underline underline-offset-4">Berkas cetak</a></p>}
                {p?.qa_flags.map((f) => <p key={f.message} className="mt-1 text-ink-muted">{f.message}</p>)}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
    <div className="space-y-4 border-sand-200 max-lg:border-t max-lg:pt-5 lg:border-l lg:pl-6">
      {can(me, "orders", "qc") && <address className="text-sm not-italic leading-relaxed"><strong>{o.contact_name}</strong>{o.contact_company && <><br />{o.contact_company}</>}<br />{o.contact_phone}{o.contact_email && <><br />{o.contact_email}</>}<br />{o.shipping_address}{o.shipping_map && <a href={o.shipping_map} target="_blank" rel="noreferrer" className="mt-1 block font-semibold text-amber underline underline-offset-4">Buka titik di Google Maps</a>}</address>}
      {o.tracking_number && <p className="text-sm">Resi <strong className="font-mono">{o.tracking_number}</strong></p>}
      {can(me, stepPerm(OPS_NEXT[o.status])) || !OPS_NEXT[o.status] ? <Advance id={o.id} status={o.status} needsReason={o.proofs.some((p) => p.qa_score < PASS_SCORE)} /> : <p className="text-sm text-ink-muted">Langkah berikutnya dikerjakan bagian lain.</p>}
    </div>
  </article>
);
export const Jobs = ({ orders, empty, me }: { orders: OpsOrder[]; empty: string; me: Staff }) => orders.length ? <div className="space-y-4">{orders.map((o) => <Job key={o.id + o.status} o={o} me={me} />)}</div> : <p className="card p-10 text-center text-sm text-ink-muted">{empty}</p>;
