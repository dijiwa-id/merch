import Link from "@/components/Link";
import { Wordmark } from "@/components/ui";
export default () => <main className="grid min-h-dvh place-items-center p-6 text-center"><div><Wordmark /><h1 className="mt-10 font-serif text-5xl font-semibold">Halaman tidak ditemukan</h1><p className="mt-3 text-ink-muted">Tautannya salah, atau pesanan ini dibuat di browser lain.</p><Link href="/" className="btn mt-6">Ke beranda</Link></div></main>;
