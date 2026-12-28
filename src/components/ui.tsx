import Link from "@/components/Link";
import { menuOf, type Staff } from "@/lib/roles";
import { STATUS_LABEL, type Profile, type Status } from "@/lib/types";
import { Logout } from "./actions";
import { Menu } from "./Menu";
import { Nav } from "./Nav";

export const Wordmark = ({ light }: { light?: boolean }) => (
  <Link href="/" className="inline-block shrink-0" aria-label="dijiwa.merch, beranda">
    <img src={light ? "/logo-light.svg" : "/logo.svg"} alt="" width={182} height={40} className="h-8 w-auto sm:h-10" />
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
  { href: "/brand-kits", label: "Brand Kit" }, { href: "/finance", label: "Finance & Invoice" },
];

/** Siapa yang sedang masuk: diklik membuka profil dan pengaturannya, dengan tombol keluar di bawahnya. */
export const UserPanel = ({ name, note, ops }: { name: string; note: string; ops?: boolean }) => (
  <div className="space-y-3">
    <Link href={ops ? "/ops/account" : "/account"} aria-label={`Profil dan pengaturan, ${name}`} className="flex items-center gap-3 rounded-2xl border border-sand-200 p-3 transition-colors hover:border-sand-400 hover:bg-sand-50">
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-sm font-semibold text-white">{name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>
      <span className="min-w-0 flex-1 text-sm"><span className="block truncate font-semibold">{name}</span><span className="block truncate text-xs text-ink-muted">{note}</span></span>
      <svg viewBox="0 0 24 24" className="size-4 shrink-0 fill-none stroke-ink-soft" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
    </Link>
    <Logout ops={ops} />
  </div>
);

/** Halaman pelanggan mengirim `user` (null = belum masuk), halaman tim mengirim `staff`. */
export function Shell({ title, meta, staff, user, credits, children }: { title: string; meta?: React.ReactNode; staff?: Staff; user?: { profile: Profile | null } | null; credits?: number | null; children: React.ReactNode }) {
  const nav = staff ? menuOf(staff) : CUSTOMER_NAV;
  const who = staff ? <UserPanel ops name={staff.name} note={staff.role} /> : user?.profile ? <UserPanel name={user.profile.name} note={user.profile.email} /> : <Link href="/login" className="btn-line w-full">Masuk</Link>;
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[248px_minmax(0,1fr)] print:block">
      <aside className="border-sand-200 bg-white max-lg:border-b lg:border-r print:hidden">
        <div className="flex flex-col p-4 max-lg:py-3 lg:sticky lg:top-0 lg:h-dvh lg:gap-6 lg:p-5">
          <div className="flex items-center justify-between px-2"><Wordmark /><div className="lg:hidden"><Menu links={nav}>{who}</Menu></div></div>
          <div className="min-h-0 overflow-y-auto max-lg:hidden"><Nav links={nav} /></div>
          <div className="mt-auto space-y-4 max-lg:hidden">
            {credits != null && <div className="flex justify-between rounded-2xl border border-sand-200 bg-sand-100 p-4 text-xs"><span className="font-semibold">Kredit AI</span><span className="font-mono font-semibold text-amber">{credits}</span></div>}
            {who}
          </div>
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

/** Tab yang masing-masing punya alamat sendiri; di layar sempit bisa digeser. */
export const Tabs = ({ label, tabs, current }: { label: string; tabs: { href: string; label: string }[]; current: string }) => (
  <nav aria-label={label} className="mb-6 overflow-x-auto border-b border-sand-300 [scrollbar-width:none]">
    <ul className="flex w-max min-w-full gap-1 sm:gap-3">{tabs.map((t) => (
      <li key={t.href}><Link href={t.href} aria-current={t.href === current ? "page" : undefined} className="block whitespace-nowrap border-b-2 border-transparent px-3 py-3 text-sm font-medium text-ink-muted transition-colors hover:text-ink focus-visible:-outline-offset-2 aria-[current]:border-ink aria-[current]:font-semibold aria-[current]:text-ink sm:px-4">{t.label}</Link></li>
    ))}</ul>
  </nav>
);

export const Empty = ({ title, children, href = "/onboarding", action = "Mulai pesanan" }: { title: string; children: React.ReactNode; href?: string; action?: string }) => (
  <div className="card px-6 py-16 text-center">
    <h2 className="font-serif text-3xl font-semibold">{title}</h2>
    <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-muted">{children}</p>
    <Link href={href} className="btn mt-6">{action}</Link>
  </div>
);
