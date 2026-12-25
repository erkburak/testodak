/** Yönetimden girilen head kodu: denetim, ayrıştırma ve izin verilen adresler. next.config.ts de kullanır; başka dosya içe aktarmaz. */
export const HEAD_SAYFALAR = ["/", "/okul-oncesi", "/gizlilik-politikasi", "/kullanim-kosullari", "/kvkk-aydinlatma-metni", "/kayit", "/hos-geldin"];
export const headSayfasi = (p: string) => HEAD_SAYFALAR.includes(p.replace(/(.)\/$/, "$1"));
export const GOOGLE = {
  script: ["https://*.googletagmanager.com", "https://*.google-analytics.com", "https://www.googleadservices.com", "https://googleads.g.doubleclick.net", "https://www.google.com"],
  baglanti: ["https://*.googletagmanager.com", "https://*.google-analytics.com", "https://*.analytics.google.com", "https://*.g.doubleclick.net", "https://ad.doubleclick.net", "https://www.googleadservices.com", "https://pagead2.googlesyndication.com", "https://www.google.com", "https://google.com", "https://www.google.com.tr"],
  cerceve: ["https://www.googletagmanager.com", "https://td.doubleclick.net", "https://bid.g.doubleclick.net"],
};
export interface HeadScript { attrs: Record<string, string>; kod: string }
export interface HeadMeta { name?: string; property?: string; content: string }
const izinli = (src: string) => { try { const u = new URL(src); return u.protocol === "https:" && GOOGLE.script.some((k) => { const h = k.slice(8); return h.startsWith("*.") ? u.hostname.endsWith(h.slice(1)) : u.hostname === h; }); } catch { return false; } };
const coz = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const ozellik = (s: string) => Object.fromEntries([...s.matchAll(/([a-zA-Z][\w:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)].map((m) => [m[1].toLowerCase(), coz(m[2] ?? m[3] ?? m[4] ?? "")]));
/** Kod bozuksa ya da izin verilmeyen bir şey içeriyorsa hata metni döner. */
export function headCoz(ham: string): { scripts: HeadScript[]; metalar: HeadMeta[]; hata?: string } {
  const scripts: HeadScript[] = [], metalar: HeadMeta[] = [], hata = (h: string) => ({ scripts: [], metalar: [], hata: h }); let h = "";
  const kalan = ham.replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (_, a: string, kod: string) => {
    const attrs = ozellik(a); if (Object.keys(attrs).some((k) => k.startsWith("on"))) h ||= "script etiketinde onload gibi olay alanları kullanılamaz.";
    if ("src" in attrs && !izinli(attrs.src)) h ||= `Yalnızca Google adreslerinden kod yüklenebilir. İzin verilmeyen adres: ${attrs.src.slice(0, 120)}`;
    if (!("src" in attrs) && !kod.trim()) return ""; scripts.push({ attrs, kod: "src" in attrs ? "" : kod.trim() }); return "";
  }).replace(/<!--[\s\S]*?-->/g, "").replace(/<meta\b((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi, (_, a: string) => {
    const m = ozellik(a); if ("http-equiv" in m || !(m.name || m.property) || !m.content) h ||= "meta etiketinde name ve content bulunmalı."; else metalar.push({ ...(m.name ? { name: m.name } : { property: m.property }), content: m.content }); return "";
  }).trim();
  if (h) return hata(h);
  if (/<noscript/i.test(kalan)) return hata("noscript bölümü head alanına konmaz. Yalnızca script bölümünü yapıştırın.");
  if (kalan) return hata("Yalnızca script ve meta etiketleri yapıştırılabilir. Kodun başı ya da sonu eksik kalmış olabilir.");
  return { scripts, metalar };
}
