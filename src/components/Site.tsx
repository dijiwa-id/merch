import Link from "@/components/Link";
import { getContent } from "@/lib/cms";
import { getUser, getStaff } from "@/lib/session";
import { Menu } from "./Menu";
import { UserPanel, Wordmark } from "./ui";

export async function SiteHeader({ light, draft }: { light?: boolean; draft?: boolean }) {
  const { header } = await getContent(draft);
  const staff = await getStaff(), member = (await getUser())?.profile;
  const line = `btn-line ${light ? "!border-white/45 !bg-white/10 !text-white backdrop-blur-sm hover:!bg-white/25" : ""}`;
  return (
  <header className={`relative z-10 flex items-center justify-between gap-4 px-5 py-4 sm:px-10 sm:py-6 lg:px-14 ${light ? "text-white" : ""}`}>
    <div className="flex items-center gap-10">
      <Wordmark light={light} />
      <nav aria-label="Situs" className="hidden gap-7 text-sm font-medium md:flex">{header.links.map((l, i) => <Link key={i} href={l.href} className="underline-offset-8 hover:underline">{l.label}</Link>)}</nav>
    </div>
    <div className="hidden shrink-0 items-center gap-2 text-sm font-medium md:flex">
      {staff ? <Link href="/ops" className={`btn ${light ? "!bg-sand-200 !text-ink hover:!bg-white" : ""}`}>Ke dashboard</Link> : <>
      {member ? <><Link href="/account" className="max-w-40 truncate px-3 py-2.5 font-semibold underline-offset-8 hover:underline" aria-label={`Profil dan pengaturan, ${member.name}`}>{member.name.split(" ")[0]}</Link><Link href="/orders" className={line}>Pesanan saya</Link></> : <><Link href="/login" className="px-3 py-2.5 font-semibold underline-offset-8 hover:underline">Masuk</Link><Link href="/signup" className={line}>Daftar</Link></>}
      <Link href="/onboarding" className={`btn ${light ? "!bg-sand-200 !text-ink hover:!bg-white" : ""}`}>{header.button}</Link></>}
    </div>
    <div className="md:hidden">
      <Menu light={light} links={[...header.links, ...(member ? [{ href: "/orders", label: "Pesanan saya" }] : []), { href: "/order-guide", label: "Cara pesan" }]}>
        {staff ? <Link href="/ops" className="btn">Ke dashboard</Link> : <>
          <Link href="/onboarding" className="btn">{header.button}</Link>
          {member ? <UserPanel name={member.name} note={member.email} /> : <div className="grid grid-cols-2 gap-3"><Link href="/login" className="btn-line">Masuk</Link><Link href="/signup" className="btn-line">Daftar</Link></div>}
        </>}
      </Menu>
    </div>
  </header>
  );
}

export async function SiteFooter({ draft }: { draft?: boolean }) {
  const { header, footer } = await getContent(draft);
  return (
  <footer className="border-t border-sand-200 bg-white">
    <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 text-sm sm:grid-cols-2 sm:px-8 lg:grid-cols-[2fr_1fr_1fr_1fr]">
      <div><Wordmark /><p className="mt-3 max-w-sm leading-relaxed text-ink-muted">{footer.text}</p></div>
      <nav aria-label="Kaki halaman"><ul className="space-y-2.5">{[...header.links, ...footer.links].map((l, i) => <li key={i}><Link href={l.href} className="hover:underline">{l.label}</Link></li>)}<li><Link href="/orders" className="hover:underline">Pesanan saya</Link></li></ul></nav>
      <nav aria-label="Informasi pemesanan"><ul className="space-y-2.5"><li><Link href="/order-guide" className="hover:underline">Cara pesan</Link></li><li><Link href="/terms" className="hover:underline">Syarat & Ketentuan</Link></li><li><Link href="/terms#data-pribadi" className="hover:underline">Data pribadi</Link></li></ul></nav>
      <div className="space-y-2.5"><a href={`mailto:${footer.email}`} className="font-semibold underline-offset-4 hover:underline">{footer.email}</a><p className="text-ink-muted">© {Math.max(2027, new Date().getFullYear())} {footer.copyright}</p></div>
    </div>
  </footer>
  );
}

export const DraftBar = ({ back = "/ops/content" }: { back?: string }) => <p role="status" className="sticky top-0 z-50 bg-amber-soft px-5 py-2.5 text-center text-sm font-semibold text-amber print:hidden">Pratinjau draf, belum terlihat pengunjung. <Link href={back} className="underline underline-offset-4">Kembali ke editor</Link></p>;
