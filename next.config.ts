import type { NextConfig } from "next";
const supa = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", dev = process.env.NODE_ENV !== "production";
const csp = [
  "default-src 'self'", `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'", "font-src 'self' data:",
  `img-src 'self' data: blob: ${supa}`, `connect-src 'self' ${supa}${dev ? " ws:" : ""}`, "frame-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'",
].join("; ");
const pdfAssets = ["./node_modules/pdfjs-dist/{cmaps,standard_fonts,wasm,iccs}/**", "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs", "./node_modules/tesseract.js/src/**", "./node_modules/tesseract.js-core/**", "./node_modules/{bmp-js,wasm-feature-detect,zlibjs,regenerator-runtime,is-url,node-fetch,whatwg-url,tr46,webidl-conversions}/**", "./assets/ocr/**"];
export default {
  distDir: process.env.NEXT_DIST || ".next", poweredByHeader: false, agentRules: false, experimental: { agentUpgrade: false },
  serverExternalPackages: ["pdfjs-dist", "@napi-rs/canvas", "sharp", "tesseract.js", "pdfkit", "svg-to-pdfkit", "mathjax-full", "postgres"],
  outputFileTracingIncludes: { "/api/**": [...pdfAssets, "./assets/fonts/**"] },
  // Kaldırılan sayfaların eski bağlantıları
  redirects: async () => [{ source: "/panel/pdf/:path*", destination: "/panel/soru-kirp", permanent: false }, { source: "/dene", destination: "/kayit", permanent: false }, { source: "/panel/kredi", destination: "/panel/abonelik", permanent: false }],
  headers: async () => [{ source: "/:path*", headers: [
    { key: "Content-Security-Policy", value: csp }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "SAMEORIGIN" }, { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" }, { key: "Strict-Transport-Security", value: "max-age=31536000" }] }],
} as NextConfig;
