/** Baskı motorunun ortak modeli: her sayfa milimetre ölçülü öğelerden oluşur. Ekrandaki önizleme ve PDF aynı SVG'den üretilir. */
import CIZIM from "./cizimler.json"; import CIZIM_AD from "./cizim-ad.json"; import HARF from "./harfler.json"; import OLCU from "./olcu.json";
export type Yazitipi = "baslik" | "metin" | "kalin"; export type Hiza = "sol" | "orta" | "sag"; export type CizimStil = "renk" | "cizgi" | "golge" | "kesim";
export type SekilTur = "dik" | "oval" | "ucgen" | "yildiz" | "kalp" | "baklava" | "altigen" | "yarim" | "yol";
interface Kutu { id: string; x: number; y: number; w: number; h: number }
export type Oge =
  | (Kutu & { t: "yazi"; metin: string; b: number; r: string; f: Yazitipi; a: Hiza })
  | (Kutu & { t: "cizim"; ad: string; s: CizimStil; aci?: number; ayna?: boolean; /** Çizimin gösterilen bölümü: sol, üst, en, boy (0-1) */ kirp?: [number, number, number, number]; op?: number })
  | (Kutu & { t: "sekil"; tur: SekilTur; d?: string; dolgu: string | null; cizgi: string | null; kal: number; kesik?: number; rx?: number })
  | (Kutu & { t: "harf"; metin: string; dolgu: string | null; cizgi: string | null; kal: number; kesik?: number; em?: number; ust?: number; alt?: number });
export interface Sayfa { id: string; yon: "dikey" | "yatay"; zemin?: string; ogeler: Oge[] }
export const cizimler = CIZIM as Record<string, string>; export const cizimAd = CIZIM_AD as unknown as Record<string, [string, string]>;
export const boyut = (s: Pick<Sayfa, "yon">) => (s.yon === "yatay" ? { W: 297, H: 210 } : { W: 210, H: 297 });
export const kid = () => Math.random().toString(36).slice(2, 9);
const G = OLCU as Record<Yazitipi, Record<string, number>>, MM = 0.352778;
export const satirH = (b: number) => b * MM * 1.32;
export const genislik = (s: string, b: number, f: Yazitipi) => { let w = 0; for (const c of s) w += G[f][c] ?? 600; return (w / 1000) * b * MM; };
/** Metni verilen genişliğe böler; satıra sığmayan tek sözcük harfinden bölünür. */
export function sar(metin: string, b: number, f: Yazitipi, w: number): string[] {
  const out: string[] = [];
  for (const p of metin.split("\n")) { let s = ""; for (let k of p.split(" ")) { if (genislik(s ? `${s} ${k}` : k, b, f) <= w) { s = s ? `${s} ${k}` : k; continue; } if (s) out.push(s); while (genislik(k, b, f) > w && k.length > 1) { let n = k.length - 1; while (n > 1 && genislik(k.slice(0, n), b, f) > w) n--; out.push(k.slice(0, n)); k = k.slice(n); } s = k; } out.push(s); }
  return out;
}
export const yaziH = (m: string, b: number, f: Yazitipi, w: number) => sar(m, b, f, w).length * satirH(b);
/** Verilen kutuya sığan en büyük punto */
export function sigdir(m: string, f: Yazitipi, w: number, h: number, max: number, min = 9) { let b = max; while (b > min && (yaziH(m, b, f, w) > h || m.split(/\s/).some((k) => genislik(k, b, f) > w))) b -= 0.5; return b; }
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!), n2 = (v: number) => String(Math.round(v * 100) / 100);
const isik = (h: string) => { const n = parseInt(h.slice(1), 16); return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255; };
const onbellek = new Map<string, string>();
function govde(ad: string, s: CizimStil): string {
  const k = ad + s, v = onbellek.get(k); if (v) return v; const b = Object.hasOwn(cizimler, ad) ? cizimler[ad] : cizimler.yildiz, boya = (r: string, c?: string, w = 0) => b.replace(/ (opacity|stroke(-\w+)?)="[^"]*"/g, "").replace(/fill="#[0-9a-fA-F]{3,6}"/g, `fill="${r}"${c ? ` stroke="${c}" stroke-width="${w}" stroke-linejoin="round"` : ""}`);
  const uzun = (h: string) => (h.length === 4 ? "#" + [...h.slice(1)].map((c) => c + c).join("") : h);
  const r = s === "golge" ? boya("#4a4d5e") : s === "cizgi" ? b.replace(/ (opacity|stroke(-\w+)?)="[^"]*"/g, "").replace(/<(path|circle|ellipse|rect)([^>]*)fill="(#[0-9a-fA-F]{3,6})"([^>]*)>/g, (_, t, a, h, z) => { const d = /d="([^"]*)"/.exec(a + z)?.[1] ?? "", goz = isik(uzun(h)) < 0.16 && t === "path" && d.length < 90; return `<${t}${a}fill="${goz ? "#222222" : "#ffffff"}" stroke="#222222" stroke-width="0.32" stroke-linejoin="round"${z}>`; }) : s === "kesim" ? boya("#8b8d99", "#8b8d99", 2.5) + boya("#ffffff", "#ffffff", 2.1) + b : b;
  onbellek.set(k, r); return r;
}
/** Mutlak komutlu yolu (M L C Q Z) taşır ve ölçekler. */
const yolla = (d: string, x: number, y: number, kx: number, ky = kx) => d.replace(/-?[\d.]+(?:e-?\d+)?/g, ((i) => (v: string) => n2(i++ % 2 ? +v * ky + y : +v * kx + x) + " ")(0));
const cokgen = (n: number, w: number, h: number, ic = 1, bas = -Math.PI / 2) => { const p = Array.from({ length: ic < 1 ? n * 2 : n }, (_, i) => { const a = bas + (i * 2 * Math.PI) / (ic < 1 ? n * 2 : n), r = ic < 1 && i % 2 ? ic : 1; return [r * Math.cos(a), r * Math.sin(a)]; }), X = p.map((q) => q[0]), Y = p.map((q) => q[1]), a = Math.min(...X), b = Math.min(...Y), c = w / (Math.max(...X) - a), e = h / (Math.max(...Y) - b); return "M" + p.map((q) => `${(q[0] - a) * c} ${(q[1] - b) * e}`).join("L") + "Z"; };
export function sekilYol(tur: SekilTur, w: number, h: number): string {
  switch (tur) {
    case "ucgen": return `M${w / 2} 0L${w} ${h}L0 ${h}Z`; case "yildiz": return cokgen(5, w, h, 0.45); case "altigen": return cokgen(6, w, h); case "baklava": return `M${w / 2} 0L${w} ${h / 2}L${w / 2} ${h}L0 ${h / 2}Z`;
    case "kalp": return `M${w / 2} ${h}C${w * 0.1} ${h * 0.68} 0 ${h * 0.48} 0 ${h * 0.28}C0 ${h * -0.02} ${w * 0.38} ${h * -0.1} ${w / 2} ${h * 0.2}C${w * 0.62} ${h * -0.1} ${w} ${h * -0.02} ${w} ${h * 0.28}C${w} ${h * 0.48} ${w * 0.9} ${h * 0.68} ${w / 2} ${h}Z`;
    case "yarim": return `M0 ${h}C0 ${h * -0.33} ${w} ${h * -0.33} ${w} ${h}Z`; default: return "";
  }
}
const H = HARF as unknown as { em: number; harf: Record<string, [number, string]> };
/** Harflerin çizgi yolu, sınırları ve genişliği (1 em = 1) */
export function harfYol(m: string) {
  let x = 0; const d: string[] = []; let l = 9, t = 9, r = -9, b = -9;
  for (const c of m) { const h = H.harf[c]; if (!h) { x += 0.3; continue; } const p = yolla(h[1], 0, 0, 1); (p.match(/-?[\d.]+/g) ?? []).forEach((v, i) => { const u = +v / H.em; if (i % 2) { t = Math.min(t, u); b = Math.max(b, u); } else { l = Math.min(l, u + x); r = Math.max(r, u + x); } }); d.push(h[1].replace(/-?[\d.]+/g, ((i) => (v: string) => (i++ % 2 ? +v / H.em : +v / H.em + x).toFixed(4) + " ")(0))); x += h[0] / H.em; }
  return d.length ? { d: d.join(""), l, t, r, b } : { d: "", l: 0, t: 0, r: 1, b: 1 };
}
export type Yazilar = Record<Yazitipi, string>;
const ozn = (o: { dolgu: string | null; cizgi: string | null; kal: number; kesik?: number }) => `fill="${o.dolgu ?? "none"}"${o.cizgi && o.kal ? ` stroke="${o.cizgi}" stroke-width="${o.kal}" stroke-linejoin="round" stroke-linecap="round"${o.kesik ? ` stroke-dasharray="${o.kesik} ${o.kesik * 0.9}"` : ""}` : ""}`;
export function ogeSvg(o: Oge, yazi?: Yazilar): string {
  const { x, y, w, h } = o;
  switch (o.t) {
    case "yazi": { const lh = satirH(o.b), z = o.b * MM, X = o.a === "sol" ? x : o.a === "orta" ? x + w / 2 : x + w, an = { sol: "start", orta: "middle", sag: "end" }[o.a]; return `<g ${yazi ? `style="font-family:${yazi[o.f]};font-weight:${o.f === "metin" ? 400 : 700};font-kerning:none"` : `font-family="${o.f}"`} font-size="${n2(z)}" fill="${o.r}" text-anchor="${an}">${sar(o.metin, o.b, o.f, w).map((s, i) => (s.trim() ? `<text x="${n2(X)}" y="${n2(y + i * lh + z * (o.f === "baslik" ? 0.98 : 1.02))}">${esc(s)}</text>` : "")).join("")}</g>`; }
    case "cizim": {
      const [kx, ky, kw, kh] = o.kirp ?? [0, 0, 1, 1], k = Math.min(w / (32 * kw), h / (32 * kh)), gx = x + (w - 32 * kw * k) / 2 - 32 * kx * k, gy = y + (h - 32 * kh * k) / 2 - 32 * ky * k, cl = o.kirp ? `k${o.id}` : "", mx = x + w / 2, my = y + h / 2;
      const ic = `<g transform="translate(${n2(gx + (o.ayna ? 32 * k : 0))} ${n2(gy)}) scale(${o.ayna ? -k : k} ${k})"${o.op ? ` opacity="${o.op}"` : ""}>${govde(o.ad, o.s)}</g>`, cik = cl ? `<clipPath id="${cl}"><rect x="${n2(gx + 32 * kx * k)}" y="${n2(gy + 32 * ky * k)}" width="${n2(32 * kw * k)}" height="${n2(32 * kh * k)}"/></clipPath><g clip-path="url(#${cl})">${ic}</g>` : ic;
      return o.aci ? `<g transform="rotate(${o.aci} ${n2(mx)} ${n2(my)})">${cik}</g>` : cik;
    }
    case "sekil": if (o.tur === "dik") return `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" rx="${o.rx ?? 0}" ${ozn(o)}/>`; if (o.tur === "oval") return `<ellipse cx="${n2(x + w / 2)}" cy="${n2(y + h / 2)}" rx="${n2(w / 2)}" ry="${n2(h / 2)}" ${ozn(o)}/>`; if (o.tur === "yol") return `<path d="${yolla(o.d ?? "", x, y, w || 1, h || 1)}" ${ozn(o)}/>`; return `<path d="${yolla(sekilYol(o.tur, w, h), x, y, 1)}" ${ozn(o)}/>`;
    case "harf": { const p = harfYol(o.metin); if (!p.d) return ""; const em = o.em ?? Math.min(w / (p.r - p.l), h / (p.b - p.t)), ust = o.ust ?? p.t, alt = o.alt ?? p.b; return `<path d="${yolla(p.d, x + w / 2 - ((p.l + p.r) / 2) * em, y + h / 2 - ((ust + alt) / 2) * em, em)}" ${ozn(o)}/>`; }
  }
}
export function sayfaSvg(s: Sayfa, yazi?: Yazilar): string { const { W, H } = boyut(s); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${s.zemin && s.zemin !== "#ffffff" ? `<rect width="${W}" height="${H}" fill="${s.zemin}"/>` : ""}${s.ogeler.map((o) => ogeSvg(o, yazi)).join("")}</svg>`; }
/** Tohumlu rastgelelik: aynı tohum aynı sayfayı üretir. */
export function zar(tohum: number) {
  let a = tohum >>> 0; const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const tam = (x: number, y: number) => x + Math.floor(r() * (y - x + 1)), karistir = <T,>(l: readonly T[]) => { const o = [...l]; for (let i = o.length - 1; i > 0; i--) { const j = tam(0, i); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  /** Hiçbir öğe kendi yerinde kalmaz (uzunluk 1 değilse). */
  const kaydir = <T,>(l: readonly T[]) => { const p = karistir(l.map((_, i) => i)), o = [...l]; p.forEach((v, i) => { o[v] = l[p[(i + 1) % p.length]]; }); return o; };
  return { r, tam, karistir, kaydir, sec: <T,>(l: readonly T[]) => l[tam(0, l.length - 1)], al: <T,>(l: readonly T[], n: number) => { let o: T[] = []; while (o.length < n && l.length) o = [...o, ...karistir(l)]; return o.slice(0, n); } };
}
export type Zar = ReturnType<typeof zar>;
/* Kısa kurucular */
export const yaz = (metin: string, x: number, y: number, w: number, b: number, e: { r?: string; f?: Yazitipi; a?: Hiza } = {}): Oge => { const f = e.f ?? "metin"; return { t: "yazi", id: kid(), metin, x, y, w, h: yaziH(metin, b, f, w), b, r: e.r ?? "#2b2d42", f, a: e.a ?? "sol" }; };
export const ciz = (ad: string, x: number, y: number, w: number, e: Partial<Extract<Oge, { t: "cizim" }>> = {}): Oge => ({ t: "cizim", id: kid(), ad, s: "renk", x, y, w, h: e.h ?? w, ...e }) as Oge;
export const sek = (tur: SekilTur, x: number, y: number, w: number, h: number, e: Partial<Extract<Oge, { t: "sekil" }>> = {}): Oge => ({ t: "sekil", id: kid(), tur, x, y, w, h, dolgu: null, cizgi: "#2b2d42", kal: 0.5, ...e }) as Oge;
/** Sayfa koordinatlarıyla serbest çizgi; kutusu noktalardan bulunur. */
export function yol(d: string, e: Partial<Extract<Oge, { t: "sekil" }>> = {}): Oge { const v = (d.match(/-?[\d.]+/g) ?? []).map(Number), X = v.filter((_, i) => !(i % 2)), Y = v.filter((_, i) => i % 2), x = Math.min(...X), y = Math.min(...Y), w = Math.max(...X) - x || 1, h = Math.max(...Y) - y || 1; let i = 0; return sek("yol", x, y, w, h, { d: d.replace(/-?[\d.]+/g, (s) => ((i++ % 2 ? +s - y : +s - x) / (i % 2 ? w : h)).toFixed(4) + " "), ...e }); }
export const har = (metin: string, x: number, y: number, w: number, h: number, e: Partial<Extract<Oge, { t: "harf" }>> = {}): Oge => ({ t: "harf", id: kid(), metin, x, y, w, h, dolgu: "#2b2d42", cizgi: null, kal: 0.6, ...e }) as Oge;
