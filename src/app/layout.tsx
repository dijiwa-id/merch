import type { Metadata } from "next";
import { Alex_Brush, Allura, Caveat, Cinzel, Cormorant_Garamond, Dancing_Script, Great_Vibes, Italiana, JetBrains_Mono, Mrs_Saint_Delafield, Parisienne, Pinyon_Script, Playfair_Display, Plus_Jakarta_Sans, Poiret_One, Sacramento } from "next/font/google";
import "./globals.css";

const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600"], style: ["normal", "italic"], variable: "--f-serif" });
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--f-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--f-mono" });
// Hanya dipakai di artwork; dimuat saat desain membutuhkannya.
const script = Great_Vibes({ subsets: ["latin"], weight: "400", variable: "--f-script", preload: false });
const roman = Cinzel({ subsets: ["latin"], variable: "--f-roman", preload: false });
const allura = Allura({ subsets: ["latin"], weight: "400", variable: "--f-allura", preload: false });
const alexbrush = Alex_Brush({ subsets: ["latin"], weight: "400", variable: "--f-alexbrush", preload: false });
const pinyon = Pinyon_Script({ subsets: ["latin"], weight: "400", variable: "--f-pinyon", preload: false });
const parisienne = Parisienne({ subsets: ["latin"], weight: "400", variable: "--f-parisienne", preload: false });
const dancing = Dancing_Script({ subsets: ["latin"], variable: "--f-dancing", preload: false });
const sacramento = Sacramento({ subsets: ["latin"], weight: "400", variable: "--f-sacramento", preload: false });
const delafield = Mrs_Saint_Delafield({ subsets: ["latin"], weight: "400", variable: "--f-delafield", preload: false });
const caveat = Caveat({ subsets: ["latin"], variable: "--f-caveat", preload: false });
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--f-playfair", preload: false });
const italiana = Italiana({ subsets: ["latin"], weight: "400", variable: "--f-italiana", preload: false });
const poiret = Poiret_One({ subsets: ["latin"], weight: "400", variable: "--f-poiret", preload: false });
const faces = [serif, sans, mono, script, roman, allura, alexbrush, pinyon, parisienne, dancing, sacramento, delafield, caveat, playfair, italiana, poiret].map((f) => f.variable).join(" ");

export const metadata: Metadata = {
  title: { default: "dijiwa.merch: souvenir custom sesuai budget", template: "%s | dijiwa.merch" },
  description: "Tentukan budget dan jumlah, lihat paket souvenir yang pasti bisa diproduksi, lalu rancang langsung di model 3D.",
};
// Harga dan kapasitas selalu dibaca dari database saat diminta.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className={faces}>{children}</body>
    </html>
  );
}
