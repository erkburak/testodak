import type { Metadata, Viewport } from "next";
import { Onest, Schibsted_Grotesk } from "next/font/google";
import { SiteKodlari } from "@/components/site-kodlari";
import { siteKodlari } from "@/lib/site-kodlari-oku";
import "./globals.css";
const body = Onest({ subsets: ["latin", "latin-ext"], variable: "--f-govde", display: "swap" });
const head = Schibsted_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--f-baslik", display: "swap" });
const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
export const metadata: Metadata = { metadataBase: new URL(site), title: { default: "Testodak: Öğretmenler için sınav hazırlama platformu", template: "%s | Testodak" }, description: "Öğretmenler için: sınav PDF’inden soruları ayırın, soru bankanızı kurun, yazılı ve A/B/C/D kitapçığı hazırlayın, online uygulayın, optik okuyun, sonuçları görün.", applicationName: "Testodak", openGraph: { type: "website", locale: "tr_TR", siteName: "Testodak" }, twitter: { card: "summary_large_image" }, formatDetection: { telephone: false } };
export const viewport: Viewport = { themeColor: "#fafaf6", colorScheme: "light" };
export default async function Root({ children }: { children: React.ReactNode }) { const kodlar = await siteKodlari(); return <html lang="tr" data-scroll-behavior="smooth" className={`${body.variable} ${head.variable}`}><body className="antialiased">{kodlar.flatMap((k) => k.metalar.map((m, i) => <meta key={k.id + i} {...m} />))}{children}<SiteKodlari kodlar={kodlar.map(({ metalar: _, ...k }) => k)} /></body></html>; }
