import Link from "@/components/Link";
import { getUser } from "@/lib/session";
import { Wordmark } from "./ui";

const LINKS = [["/catalog", "Katalog"], ["/segments/wedding", "Pernikahan"], ["/segments/corporate", "Korporat"], ["/segments/umkm", "UMKM"]] as const;

export async function SiteHeader({ light }: { light?: boolean }) {
  const member = !!(await getUser())?.profile;
  const line = `btn-line ${light ? "!border-white/45 !bg-white/10 !text-white backdrop-blur-sm hover:!bg-white/25" : ""}`;
  return (
  <header className={`relative z-10 flex items-center justify-between gap-4 px-5 py-4 sm:px-10 sm:py-6 lg:px-14 ${light ? "text-white" : ""}`}>
    <div className="flex items-center gap-10">
      <Wordmark light={light} />
      <nav aria-label="Situs" className="hidden gap-7 text-sm font-medium md:flex">{LINKS.map(([href, t]) => <Link key={href} href={href} className="underline-offset-8 hover:underline">{t}</Link>)}</nav>
    </div>
    <div className="flex shrink-0 items-center gap-2 text-sm font-medium">
      {member ? <Link href="/orders" className={line}>Pesanan saya</Link> : <><Link href="/login" className="px-3 py-2.5 font-semibold underline-offset-8 hover:underline">Masuk</Link><Link href="/signup" className={line}>Daftar</Link></>}
      <Link href="/onboarding" className={`btn max-sm:hidden ${light ? "!bg-sand-200 !text-ink hover:!bg-white" : ""}`}>Mulai pesan</Link>
    </div>
  </header>
  );
}

export const SiteFooter = () => (
  <footer className="border-t border-sand-200 bg-white">
    <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 text-sm sm:grid-cols-2 sm:px-8 lg:grid-cols-[2fr_1fr_1fr]">
      <div><Wordmark /><p className="mt-3 max-w-sm leading-relaxed text-ink-muted">Souvenir pernikahan, hampers korporat, dan merchandise UMKM. Diproduksi di workshop kami di Bandung, Jawa Barat.</p></div>
      <nav aria-label="Kaki halaman"><ul className="space-y-2.5">{LINKS.map(([href, t]) => <li key={href}><Link href={href} className="hover:underline">{t}</Link></li>)}<li><Link href="/orders" className="hover:underline">Pesanan saya</Link></li></ul></nav>
      <div className="space-y-2.5"><a href="mailto:halo@dijiwa.id" className="font-semibold underline-offset-4 hover:underline">halo@dijiwa.id</a><p className="text-ink-muted">© {new Date().getFullYear()} dijiwa.id</p></div>
    </div>
  </footer>
);
