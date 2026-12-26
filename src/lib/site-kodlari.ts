/** Yönetimden eklenen site kodları: tanınan hizmetler, denetim ve ayrıştırma. next.config.ts de kullanır; başka dosya içe aktarmaz. */
export type Yer = "hepsi" | "sinavsiz" | "tanitim";
export interface SiteKodu { id: string; ad: string; kod: string; yer: Yer; izin: boolean; acik: boolean }
export const YERLER: Record<Yer, string> = { hepsi: "Tüm site", sinavsiz: "Tüm site, öğrenci sınavları hariç", tanitim: "Tanıtım ve kayıt sayfaları" };
const TANITIM = ["/", "/pdf-test-hazirlama", "/online-test-hazirlama", "/okul-oncesi", "/gizlilik-politikasi", "/kullanim-kosullari", "/kvkk-aydinlatma-metni", "/kayit", "/hos-geldin"];
const altinda = (p: string, k: string) => p === k || p.startsWith(k + "/");
/** Yönetim panelinde hiçbir dış kod çalışmaz; orada API anahtarları girilir. */
export const yonetimde = (p: string) => altinda(p, "/yonetim");
export const sayfada = (yer: Yer, p: string) => !yonetimde(p) && (yer === "hepsi" || (yer === "sinavsiz" ? !altinda(p, "/sinav") : TANITIM.includes(p.replace(/(.)\/$/, "$1"))));
interface Hizmet { ad: string; olcum: boolean; script: string[]; baglanti: string[]; cerceve?: string[]; stil?: string[]; font?: string[]; medya?: string[]; form?: string[] }
export const HIZMETLER: Hizmet[] = [
  { ad: "Google", olcum: true, script: ["https://*.googletagmanager.com", "https://*.google-analytics.com", "https://www.googleadservices.com", "https://googleads.g.doubleclick.net", "https://www.google.com"], baglanti: ["https://*.googletagmanager.com", "https://*.google-analytics.com", "https://*.analytics.google.com", "https://*.g.doubleclick.net", "https://ad.doubleclick.net", "https://www.googleadservices.com", "https://pagead2.googlesyndication.com", "https://www.google.com", "https://google.com", "https://www.google.com.tr"], cerceve: ["https://www.googletagmanager.com", "https://td.doubleclick.net", "https://bid.g.doubleclick.net"] },
  { ad: "Tawk.to", olcum: false, script: ["https://embed.tawk.to", "https://cdn.jsdelivr.net/emojione/"], baglanti: ["https://*.tawk.to", "wss://*.tawk.to", "https://tawk.link", "https://cdn.jsdelivr.net/emojione/", "https://s3.amazonaws.com/tawk-to-pi/"], cerceve: ["https://*.tawk.to"], stil: ["https://embed.tawk.to", "https://fonts.googleapis.com", "https://cdn.jsdelivr.net/emojione/"], font: ["https://embed.tawk.to", "https://fonts.gstatic.com"], medya: ["https://embed.tawk.to"], form: ["https://*.tawk.to"] },
  { ad: "Meta (Facebook, Instagram)", olcum: true, script: ["https://connect.facebook.net"], baglanti: ["https://connect.facebook.net", "https://www.facebook.com"], cerceve: ["https://www.facebook.com"], form: ["https://www.facebook.com"] },
  { ad: "Microsoft Clarity", olcum: true, script: ["https://*.clarity.ms"], baglanti: ["https://*.clarity.ms", "https://c.bing.com"] },
  { ad: "Hotjar", olcum: true, script: ["https://*.hotjar.com"], baglanti: ["https://*.hotjar.com", "https://*.hotjar.io", "wss://*.hotjar.com"], cerceve: ["https://*.hotjar.com"], stil: ["https://*.hotjar.com"], font: ["https://*.hotjar.com"] },
  { ad: "Yandex Metrica", olcum: true, script: ["https://mc.yandex.ru", "https://mc.yandex.com", "https://yastatic.net"], baglanti: ["https://mc.yandex.ru", "https://mc.yandex.com"], cerceve: ["https://mc.yandex.ru", "https://mc.yandex.com"] },
];
/** Güvenlik kuralına (CSP) eklenecek adresler. */
export const adresler = (k: "script" | "baglanti" | "cerceve" | "stil" | "font" | "medya" | "form") => [...new Set(HIZMETLER.flatMap((h) => h[k] ?? []))];
export interface Script { attrs: Record<string, string>; kod: string }
export interface Meta { name?: string; property?: string; content: string }
export interface Cozum { scripts: Script[]; metalar: Meta[]; hizmetler: string[]; hata?: string }
const hizmet = (host: string) => HIZMETLER.find((h) => h.script.some((k) => { const a = k.slice(8).split("/")[0]; return a.startsWith("*.") ? host.endsWith(a.slice(1)) : host === a; }));
const coz = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const ozellik = (s: string) => Object.fromEntries([...s.matchAll(/([a-zA-Z][\w:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)].map((m) => [m[1].toLowerCase(), coz(m[2] ?? m[3] ?? m[4] ?? "")]));
/** Kod bozuksa ya da tanınmayan bir adrese gidiyorsa hata metni döner; böylece sessizce engellenen kod kaydedilmez. */
export function kodCoz(ham: string): Cozum {
  const scripts: Script[] = [], metalar: Meta[] = [], bulunan = new Set<string>(); let h = "";
  const bak = (host: string) => { const x = hizmet(host.toLowerCase()); if (x) bulunan.add(x.ad); else h ||= `${host.slice(0, 120)} adresi tanınan hizmetler arasında değil. Tanınanlar: ${HIZMETLER.map((y) => y.ad).join(", ")}.`; };
  const kalan = ham.replace(/<!--[\s\S]*?-->/g, "").replace(/<noscript\b[\s\S]*?<\/noscript\s*>/gi, "").replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (_, a: string, kod: string) => {
    const attrs = ozellik(a); if (Object.keys(attrs).some((k) => k.startsWith("on"))) h ||= "script etiketinde onload gibi olay alanları kullanılamaz.";
    if ("src" in attrs) { let u: URL | null = null; try { u = new URL(attrs.src); } catch {} if (u?.protocol === "https:") bak(u.hostname); else h ||= "Kodun adresi https:// ile başlamalı."; }
    else { if (!kod.trim()) return ""; for (const m of kod.matchAll(/["'`](?:https?:|wss?:)?\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi)) bak(m[1]); }
    scripts.push({ attrs, kod: "src" in attrs ? "" : kod.trim() }); return "";
  }).replace(/<meta\b((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi, (_, a: string) => {
    const m = ozellik(a); if ("http-equiv" in m || !(m.name || m.property) || !m.content) h ||= "meta etiketinde name ve content bulunmalı."; else metalar.push({ ...(m.name ? { name: m.name } : { property: m.property }), content: m.content }); return "";
  }).trim();
  if (!h && kalan) h = "Yalnızca script ve meta etiketleri yapıştırılabilir. Kodun başı ya da sonu eksik kalmış olabilir.";
  if (!h && !scripts.length && !metalar.length) h = "Kodu yapıştırın.";
  return h ? { scripts: [], metalar: [], hizmetler: [], hata: h } : { scripts, metalar, hizmetler: [...bulunan] };
}
/** Reklam ve ölçüm kodlarında çerez izni baştan açık önerilir. */
export const izinOner = (c: Cozum) => c.hizmetler.some((a) => HIZMETLER.find((h) => h.ad === a)?.olcum);
