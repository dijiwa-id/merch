import Link from "@/components/Link";
import { STATUS_LABEL, type Status } from "@/lib/types";
import { Nav } from "./Nav";

export const Wordmark = ({ light }: { light?: boolean }) => (
  <Link href="/" className="inline-block shrink-0" aria-label="dijiwa.merch, beranda">
    <img src={light ? "/logo-light.svg" : "/logo.svg"} alt="" width={182} height={40} className="h-9 w-auto sm:h-10" />
  </Link>
);

export function Badge({ status }: { status: Status }) {
  const tone = ["QC_APPROVED", "FINAL_PAID", "DP_PAID", "DONE"].includes(status) ? "bg-ok-soft text-ok" : ["PRODUCTION", "PREFLIGHT", "PROOF_LOCKED"].includes(status) ? "bg-amber-soft text-amber" : "bg-sand-200 text-ink";
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{STATUS_LABEL[status]}</span>;
}

export const Notice = ({ tone = "bad", children }: { tone?: "bad" | "ok" | "warn"; children: React.ReactNode }) => (
  <p role={tone === "bad" ? "alert" : "status"} className={`rounded-xl px-3.5 py-2.5 text-sm ${{ bad: "bg-bad-soft text-bad", ok: "bg-ok-soft text-ok", warn: "bg-amber-soft text-amber" }[tone]}`}>{children}</p>
);

export const CUSTOMER_NAV = [
  { href: "/studio/canvas", label: "Studio 3D" }, { href: "/studio/proof", label: "Proof & Artwork" }, { href: "/orders", label: "Pesanan Saya" },
  { href: "/brand-kits", label: "Brand Kit" }, { href: "/finance", label: "Finance & Invoice" }, { href: "/account", label: "Profil Saya" },
];
const OPS_NAV = [{ href: "/ops/queue", label: "Antrean mesin" }, { href: "/ops/preflight", label: "Preflight" }, { href: "/ops/qc-dispatch", label: "QC & pengiriman" }];
export const ADMIN_NAV = [
  { href: "/ops/overview", label: "Ringkasan" }, { href: "/ops/orders", label: "Semua pesanan" }, ...OPS_NAV,
  { href: "/ops/customers", label: "Pelanggan" }, { href: "/ops/testimonials", label: "Testimoni" }, { href: "/ops/bom-pricing", label: "HPP & margin" }, { href: "/ops/settings", label: "Pengaturan" },
];
export const opsNav = (role: "admin" | "ops") => (role === "admin" ? ADMIN_NAV : OPS_NAV);

export function Shell({ title, meta, nav = CUSTOMER_NAV, credits, children }: { title: string; meta?: React.ReactNode; nav?: typeof CUSTOMER_NAV; credits?: number | null; children: React.ReactNode }) {
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[248px_minmax(0,1fr)] print:block">
      <aside className="border-sand-200 bg-white max-lg:border-b lg:border-r print:hidden">
        <div className="flex flex-col gap-3 p-4 lg:sticky lg:top-0 lg:h-dvh lg:gap-6 lg:p-5">
          <div className="px-2"><Wordmark /></div>
          <Nav links={nav} />
          {credits != null && (
            <div className="mt-auto hidden rounded-2xl border border-sand-200 bg-sand-100 p-4 lg:block">
              <div className="flex justify-between text-xs"><span className="font-semibold">Kredit AI</span><span className="font-mono font-semibold text-amber">{credits}</span></div>
            </div>
          )}
        </div>
      </aside>
      <main className="min-w-0 px-4 py-6 sm:px-7 lg:py-8">
        <div className="mx-auto max-w-[1360px]">
          <header className="mb-6 print:hidden">
            <h1 className="font-serif text-4xl font-semibold leading-tight">{title}</h1>
            {meta && <div className="mt-1 text-sm text-ink-muted">{meta}</div>}
          </header>
          {children}
        </div>
      </main>
    </div>
  );
}

export const Empty = ({ title, children, href = "/onboarding", action = "Mulai pesanan" }: { title: string; children: React.ReactNode; href?: string; action?: string }) => (
  <div className="card px-6 py-16 text-center">
    <h2 className="font-serif text-3xl font-semibold">{title}</h2>
    <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-muted">{children}</p>
    <Link href={href} className="btn mt-6">{action}</Link>
  </div>
);
