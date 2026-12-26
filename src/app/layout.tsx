import type { Metadata, Viewport } from "next";
import { Onest, Schibsted_Grotesk } from "next/font/google";
import { SiteKodlari } from "@/components/site-kodlari";
import { WhatsApp } from "@/components/whatsapp";
import { siteKodlari } from "@/lib/site-kodlari-oku";
import "./globals.css";
const body = Onest({ subsets: ["latin", "latin-ext"], variable: "--f-govde", display: "swap" });
const head = Schibsted_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--f-baslik", display: "swap" });
const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
export const metadata: Metadata = { metadataBase: new URL(site), title: { default: "Öğretmenler İçin PDF’den Test Hazırlama Programı | Testodak", template: "%s | Testodak" }, description: "Öğretmenler için online test hazırlama programı. PDF’den soruları seçin, testinizi yazdırın, optik okuyun ya da online uygulayın. Ücretsiz başlayın.", applicationName: "Testodak", openGraph: { type: "website", locale: "tr_TR", siteName: "Testodak" }, twitter: { card: "summary_large_image" }, formatDetection: { telephone: false } };
export const viewport: Viewport = { themeColor: "#fafaf6", colorScheme: "light" };
export default async function Root({ children }: { children: React.ReactNode }) { const kodlar = await siteKodlari(); return <html lang="tr" data-scroll-behavior="smooth" className={`${body.variable} ${head.variable}`}><body className="antialiased">{kodlar.flatMap((k) => k.metalar.map((m, i) => <meta key={k.id + i} {...m} />))}{children}<SiteKodlari kodlar={kodlar.map(({ metalar: _, ...k }) => k)} /><WhatsApp /></body></html>; }
