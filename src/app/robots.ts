import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots { const s = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"; return { rules: { userAgent: "*", allow: "/", disallow: ["/panel", "/yonetim", "/api/", "/auth/", "/hos-geldin", "/sifre-yenile"] }, sitemap: `${s}/sitemap.xml` }; }
