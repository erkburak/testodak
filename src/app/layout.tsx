import type { Metadata, Viewport } from "next";
import { Onest, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";
const body = Onest({ subsets: ["latin", "latin-ext"], variable: "--f-govde", display: "swap" });
const head = Schibsted_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--f-baslik", display: "swap" });
const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
export const metadata: Metadata = { metadataBase: new URL(site), title: { default: "Testodak: PDF’ten soru ayırma ve sınav hazırlama", template: "%s | Testodak" }, description: "Sınav PDF’inizi yükleyin, sorular tek tek ayrılıp kırpılsın. Soru bankanızı kurun, baskıya hazır sınavlar ve A/B/C/D kitapçıkları hazırlayın.", applicationName: "Testodak", openGraph: { type: "website", locale: "tr_TR", siteName: "Testodak" }, twitter: { card: "summary_large_image" }, formatDetection: { telephone: false } };
export const viewport: Viewport = { themeColor: "#fafaf6", colorScheme: "light" };
export default function Root({ children }: { children: React.ReactNode }) { return <html lang="tr" className={`${body.variable} ${head.variable}`}><body className="antialiased">{children}</body></html>; }
