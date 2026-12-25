import type { NextConfig } from "next";
import { adresler } from "./src/lib/site-kodlari";
const supa = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", dev = process.env.NODE_ENV !== "production";
/** Dış hizmet adreslerine yönetim paneli dışında izin verilir; hangi kodun nerede çalışacağını yönetimdeki Site kodları belirler. */
const cspYap = (g: boolean) => { const x = (k: Parameters<typeof adresler>[0]) => (g ? " " + adresler(k).join(" ") : ""); return [
  "default-src 'self'", `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}${x("script")}`, `style-src 'self' 'unsafe-inline'${x("stil")}`, `font-src 'self' data:${x("font")}`, `media-src 'self' blob:${x("medya")}`,
  `img-src 'self' data: blob: ${supa}${x("baglanti")}`, `connect-src 'self' ${supa}${dev ? " ws:" : ""}${x("baglanti")}`, `frame-src 'self' blob:${x("cerceve")}`, "object-src 'none'", "base-uri 'self'", `form-action 'self'${x("form")}`, "frame-ancestors 'self'",
].join("; "); };
const pdfAssets = ["./node_modules/pdfjs-dist/{cmaps,standard_fonts,wasm,iccs}/**", "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs", "./node_modules/tesseract.js/src/**", "./node_modules/tesseract.js-core/**", "./node_modules/{bmp-js,wasm-feature-detect,zlibjs,regenerator-runtime,is-url,node-fetch,whatwg-url,tr46,webidl-conversions}/**", "./assets/ocr/**"];
export default {
  distDir: process.env.NEXT_DIST || ".next", poweredByHeader: false, agentRules: false, experimental: { agentUpgrade: false },
  serverExternalPackages: ["pdfjs-dist", "@napi-rs/canvas", "sharp", "tesseract.js", "pdfkit", "svg-to-pdfkit", "mathjax-full", "postgres"],
  outputFileTracingIncludes: { "/api/**": [...pdfAssets, "./assets/fonts/**"] },
  // Kaldırılan sayfaların eski bağlantıları
  redirects: async () => [...["/panel/sinav-olustur", "/panel/soru-bankasi"].map((source) => ({ source, destination: "/panel/soru-kirp", permanent: false })), { source: "/panel/pdf/:path*", destination: "/panel/soru-kirp", permanent: false }, { source: "/dene", destination: "/kayit", permanent: false }, { source: "/panel/kredi", destination: "/panel/abonelik", permanent: false }],
  headers: async () => [{ source: "/:path*", headers: [
    { key: "Content-Security-Policy", value: cspYap(true) }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "SAMEORIGIN" }, { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" }, { key: "Strict-Transport-Security", value: "max-age=31536000" }] }, ...["/yonetim", "/yonetim/:path*"].map((source) => ({ source, headers: [{ key: "Content-Security-Policy", value: cspYap(false) }] }))],
} as NextConfig;
