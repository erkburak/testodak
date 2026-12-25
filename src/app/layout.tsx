import type { Metadata, Viewport } from "next";
import { Onest, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";
const body = Onest({ subsets: ["latin", "latin-ext"], variable: "--f-govde", display: "swap" });
const head = Schibsted_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--f-baslik", display: "swap" });
const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
export const metadata: Metadata = { metadataBase: new URL(site), title: { default: "Testodak: Öğretmenler için sınav hazırlama platformu", template: "%s | Testodak" }, description: "Öğretmenler için: sınav PDF’inden soruları ayırın, soru bankanızı kurun, yazılı ve A/B/C/D kitapçığı hazırlayın, online uygulayın, optik okuyun, sonuçları görün.", applicationName: "Testodak", openGraph: { type: "website", locale: "tr_TR", siteName: "Testodak" }, twitter: { card: "summary_large_image" }, formatDetection: { telephone: false } };
export const viewport: Viewport = { themeColor: "#fafaf6", colorScheme: "light" };
export default function Root({ children }: { children: React.ReactNode }) { return <html lang="tr" data-scroll-behavior="smooth" className={`${body.variable} ${head.variable}`}><body className="antialiased">{children}</body></html>; }
