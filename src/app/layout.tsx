import type { Metadata } from "next";
import { Cinzel, Cormorant_Garamond, Great_Vibes, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600"], style: ["normal", "italic"], variable: "--f-serif" });
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--f-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--f-mono" });
// Hanya dipakai di artwork; dimuat saat desain membutuhkannya.
const script = Great_Vibes({ subsets: ["latin"], weight: "400", variable: "--f-script", preload: false });
const roman = Cinzel({ subsets: ["latin"], variable: "--f-roman", preload: false });

export const metadata: Metadata = {
  title: { default: "dijiwa.merch: souvenir custom sesuai budget", template: "%s | dijiwa.merch" },
  description: "Tentukan budget dan jumlah, lihat paket souvenir yang pasti bisa diproduksi, lalu rancang langsung di model 3D.",
};
// Harga dan kapasitas selalu dibaca dari database saat diminta.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className={`${serif.variable} ${sans.variable} ${mono.variable} ${script.variable} ${roman.variable}`}>{children}</body>
    </html>
  );
}
