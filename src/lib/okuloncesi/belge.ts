/** Metinli çıktılar: etkinlik, günlük plan, oyun, veli mesajı ve haftalık plan. Aynı baskı motorunun sayfalarına dizilir. */
import { z } from "zod";
import { temaOf } from "./kagit"; import { boyut, ciz, kid, sar, satirH, sek, sigdir, yaz, yaziH, type Oge, type Sayfa } from "./sahne";
import { buyult, PALETLER } from "./tanim"; import { ALAN_AD, type Alan as AlanKod, type PaletKod } from "./temalar";
export interface Bolum { id: string; baslik: string; tur: "metin" | "liste" | "adim"; icerik: string }
export interface Belge { t: "belge"; tema: string; palet: PaletKod; bilgi: string[]; bolumler: Bolum[] }
export interface HaftaEtkinlik { id: string; alan: AlanKod | "diger"; ad: string; yap: string }
export interface HaftaGun { id: string; konu: string; etkinlikler: HaftaEtkinlik[]; malzeme: string; hedef: string; soru: string }
export interface Hafta { t: "hafta"; tema: string; palet: PaletKod; bilgi: string[]; gunler: HaftaGun[] }
export interface Sahne { t: "sahne"; sayfalar: Sayfa[] }
/** Paketin kendisi yalnızca kapak bilgisi taşır; parçaları ayrı kayıtlardır. */
export interface Paket { t: "paket"; tema: string; palet: PaletKod; bilgi: string[]; alt: string }
export type Doc = Belge | Hafta | Sahne | Paket;
export const GUNLER = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma"];
export const alanAd = (a: HaftaEtkinlik["alan"]) => (a === "diger" ? "Etkinlik" : ALAN_AD[a]);
const M = 14, MUR = "#2b2d42", SOL = "#5b5e72";
/** Bölümleri sayfalara akıtır: başlık tek başına kalmaz, uzun metin satırından bölünür. */
export function belgeSayfa(baslik: string, d: Omit<Belge, "t">): Sayfa[] {
  const { W, H } = boyut({ yon: "dikey" }), p = PALETLER[d.palet], t = temaOf(d), w = W - 2 * M, B = 11.5, lh = satirH(B), son = H - 16, cikti: Sayfa[] = []; let g: Oge[] = [], y = 0;
  const yeni = () => { g = []; cikti.push({ id: kid(), yon: "dikey", ogeler: g }); y = 15; };
  yeni(); const bw = w - 34, bb = sigdir(baslik, "baslik", bw, 21, 25, 13), bh = Math.max(24, yaziH(baslik, bb, "baslik", bw) + 7); g.push(sek("dik", M, 11, w, bh, { dolgu: p.acik, cizgi: d.palet === "sade" ? p.ana : null, kal: 0.4, rx: 6 }), ciz(t.cizim[0], W - M - 23, 11 + bh / 2 - 9.5, 19), yaz(baslik, M + 6, 11 + bh / 2 - yaziH(baslik, bb, "baslik", bw) / 2, bw, bb, { f: "baslik", r: p.ana })); y = 11 + bh + 4;
  const bi = d.bilgi.filter(Boolean).join("   •   "); if (bi) { g.push(yaz(bi, M + 2, y, w - 4, 10.5, { r: SOL, f: "kalin" })); y += yaziH(bi, 10.5, "kalin", w - 4) + 3; }
  for (const b of d.bolumler) {
    const par = b.icerik.split("\n").map((s) => s.trim()).filter(Boolean); if (!par.length && !b.baslik) continue; const ic = b.tur === "metin" ? 0 : b.tur === "adim" ? 9 : 6, sat = par.map((s) => sar(s, B, "metin", w - 5 - ic));
    if (y + 10 + lh * Math.min(2, sat[0]?.length ?? 0) > son) yeni(); if (b.baslik) { g.push(sek("dik", M, y + 1.2, 2.4, 5.6, { dolgu: p.iki, cizgi: null, rx: 1.2 }), yaz(b.baslik, M + 5, y, w - 5, 14.5, { f: "baslik", r: p.ana })); y += 8.2; }
    sat.forEach((s, i) => { s.forEach((l, j) => { if (y + lh > son || (j === 0 && s.length > 1 && s.length < 4 && y + s.length * lh > son)) yeni(); if (j === 0 && b.tur === "liste") g.push(sek("oval", M + 6, y + 1.9, 1.7, 1.7, { dolgu: p.ana, cizgi: null })); if (j === 0 && b.tur === "adim") g.push(sek("oval", M + 5, y - 0.4, 6.2, 6.2, { dolgu: p.ana, cizgi: null }), yaz(String(i + 1), M + 5, y + 0.4, 6.2, 9.5, { f: "kalin", a: "orta", r: "#ffffff" })); g.push(yaz(l, M + 5 + ic, y, w - 5 - ic + 4, B)); y += lh; }); y += b.tur === "metin" ? 1.2 : 1; });
    y += 3.4;
  }
  return cikti;
}
/** Haftanın yatay özeti ve her günün ayrıntı sayfası */
export function haftaSayfa(baslik: string, d: Hafta): Sayfa[] {
  const { W, H } = boyut({ yon: "yatay" }), p = PALETLER[d.palet], t = temaOf(d), g: Oge[] = [sek("dik", 12, 10, W - 24, 21, { dolgu: p.acik, cizgi: d.palet === "sade" ? p.ana : null, kal: 0.4, rx: 6 }), ciz(t.cizim[0], 17, 12, 17), ciz(t.cizim[1], W - 34, 12, 17), yaz(baslik, 40, 20.5 - yaziH(baslik, sigdir(baslik, "baslik", W - 80, 12, 24, 12), "baslik", W - 80) / 2, W - 80, sigdir(baslik, "baslik", W - 80, 12, 24, 12), { f: "baslik", r: p.ana, a: "orta" })], bi = d.bilgi.filter(Boolean).join("   •   ");
  if (bi) g.push(yaz(bi, 12, 33, W - 24, 10.5, { a: "orta", r: SOL, f: "kalin" })); const y0 = 41, n = d.gunler.length, w = (W - 24 - (n - 1) * 3) / n, h = H - y0 - 14, renk = [p.ana, p.iki, p.uc, p.dort, p.ana];
  d.gunler.forEach((x, i) => { const X = 12 + i * (w + 3), kb = sigdir(x.konu || " ", "kalin", w - 6, 13, 11.5, 8); g.push(sek("dik", X, y0, w, h, { dolgu: "#ffffff", cizgi: "#d9dbe4", kal: 0.4, rx: 4 }), sek("dik", X, y0, w, 9, { dolgu: d.palet === "sade" ? "#ffffff" : renk[i % 5], cizgi: d.palet === "sade" ? p.ana : null, kal: 0.4, rx: 4 }), yaz(GUNLER[i], X, y0 + 1.3, w, 13, { f: "baslik", a: "orta", r: d.palet === "sade" ? p.ana : "#ffffff" }), yaz(x.konu, X + 3, y0 + 11, w - 6, kb, { f: "kalin", a: "orta" }));
    let y = y0 + 11 + yaziH(x.konu || " ", kb, "kalin", w - 6) + 3; const kal = (y0 + h - y - 2) / Math.max(1, x.etkinlikler.length); x.etkinlikler.forEach((e) => { const b = sigdir(e.ad, "metin", w - 7, Math.max(5, kal - 7), 13, 7); g.push(yaz(alanAd(e.alan), X + 3.5, y, w - 7, 9.5, { r: SOL, f: "kalin" }), yaz(e.ad, X + 3.5, y + 4, w - 7, b)); y += kal; }); });
  return [{ id: kid(), yon: "yatay", ogeler: g }, ...d.gunler.flatMap((x, i) => belgeSayfa(`${GUNLER[i]}: ${x.konu}`, { tema: d.tema, palet: d.palet, bilgi: [baslik], bolumler: [...x.etkinlikler.map((e) => ({ id: e.id, baslik: `${alanAd(e.alan)}: ${e.ad}`, tur: "metin" as const, icerik: e.yap })), { id: "m", baslik: "Materyaller", tur: "liste", icerik: x.malzeme }, { id: "h", baslik: "Kazanım ve göstergeler", tur: "liste", icerik: x.hedef }, { id: "s", baslik: "Değerlendirme soruları", tur: "liste", icerik: x.soru }] }))];
}
export const docSayfa = (baslik: string, d: Doc): Sayfa[] => (d.t === "sahne" ? d.sayfalar : d.t === "belge" ? belgeSayfa(baslik, d) : d.t === "hafta" ? haftaSayfa(baslik, d) : []);
/** Paketin kapağı ve içindekiler sayfası; içindekiler gerçek sayfa numaralarını gösterir. */
export function kapakli(baslik: string, d: Paket, parca: { baslik: string; tur: string; sayfalar: Sayfa[] }[]): Sayfa[] {
  const { W, H } = boyut({ yon: "dikey" }), p = PALETLER[d.palet], t = temaOf(d), bb = sigdir(baslik, "baslik", 160, 60, 46, 20), bh = yaziH(baslik, bb, "baslik", 160), sade = d.palet === "sade";
  const kapak: Oge[] = [sek("dik", 0, 0, W, H, { dolgu: p.acik, cizgi: null }), sek("dik", 14, 14, W - 28, H - 28, { dolgu: "#ffffff", cizgi: sade ? p.ana : null, kal: 0.6, rx: 12 }), ciz(t.cizim[0], 55, 42, 100), yaz(baslik, 25, 160, 160, bb, { f: "baslik", a: "orta", r: p.ana }), yaz(d.alt, 30, 164 + bh, 150, 16, { a: "orta", r: SOL }), yaz(d.bilgi.filter(Boolean).join("\n"), 30, 176 + bh, 150, 13, { a: "orta", f: "kalin" }), ...t.cizim.slice(1, 6).map((c, i) => ciz(c, 25 + i * 33, 243, 27))];
  let no = 3; const ic: Oge[] = [yaz("İçindekiler", 20, 22, 170, 28, { f: "baslik", r: p.ana })], ad = Math.min(17, 235 / Math.max(1, parca.length)); parca.forEach((x, i) => { const y = 44 + i * ad, b = sigdir(x.baslik, "kalin", 128, ad - 7, 13.5, 9); ic.push(yaz(x.tur, 20, y, 128, 9, { r: SOL }), yaz(x.baslik, 20, y + 4, 128, b, { f: "kalin" }), yaz(String(no), 160, y + 2.5, 30, 15, { f: "baslik", a: "sag", r: p.ana }), sek("dik", 20, y + ad - 1.6, 170, 0.3, { dolgu: "#d9dbe4", cizgi: null })); no += x.sayfalar.length; });
  return [{ id: kid(), yon: "dikey", ogeler: kapak }, { id: kid(), yon: "dikey", ogeler: ic }, ...parca.flatMap((x) => x.sayfalar)];
}
/* ---------- Sunucuda kaydedilen belgenin denetimi ---------- */
const s = (n: number) => z.string().max(n), sayi = z.number().min(-2000).max(2000), renk = z.string().regex(/^#[0-9a-fA-F]{6}$/), kim = z.string().max(40), kutu = { id: z.string().regex(/^[\w-]{1,40}$/), x: sayi, y: sayi, w: sayi, h: sayi };
const oge = z.discriminatedUnion("t", [z.object({ ...kutu, t: z.literal("yazi"), metin: s(3000), b: z.number().min(4).max(400), r: renk, f: z.enum(["baslik", "metin", "kalin"]), a: z.enum(["sol", "orta", "sag"]) }), z.object({ ...kutu, t: z.literal("cizim"), ad: s(40), s: z.enum(["renk", "cizgi", "golge", "kesim"]), aci: z.number().min(-360).max(360).optional(), ayna: z.boolean().optional(), kirp: z.tuple([z.number(), z.number(), z.number().min(0.01), z.number().min(0.01)]).optional(), op: z.number().min(0).max(1).optional() }),
  z.object({ ...kutu, t: z.literal("sekil"), tur: z.enum(["dik", "oval", "ucgen", "yildiz", "kalp", "baklava", "altigen", "yarim", "yol"]), d: z.string().max(60000).regex(/^[MLCQZ\d\s.,-]*$/).optional(), dolgu: renk.nullable(), cizgi: renk.nullable(), kal: z.number().min(0).max(60), kesik: z.number().min(0.1).max(50).optional(), rx: z.number().min(0).max(100).optional() }), z.object({ ...kutu, t: z.literal("harf"), metin: s(60), dolgu: renk.nullable(), cizgi: renk.nullable(), kal: z.number().min(0).max(60), kesik: z.number().min(0.1).max(50).optional(), em: z.number().max(2000).optional(), ust: z.number().optional(), alt: z.number().optional() })]);
const palet = z.enum(["lila", "nane", "gok", "seftali", "sade"]), ortak = { tema: kim, palet, bilgi: z.array(s(200)).max(12) };
export const docSema: z.ZodType<Doc> = z.discriminatedUnion("t", [
  z.object({ t: z.literal("sahne"), sayfalar: z.array(z.object({ id: kim, yon: z.enum(["dikey", "yatay"]), zemin: renk.optional(), ogeler: z.array(oge).max(900) })).min(1).max(80) }),
  z.object({ t: z.literal("belge"), ...ortak, bolumler: z.array(z.object({ id: kim, baslik: s(200), tur: z.enum(["metin", "liste", "adim"]), icerik: s(8000) })).max(40) }),
  z.object({ t: z.literal("hafta"), ...ortak, gunler: z.array(z.object({ id: kim, konu: s(200), etkinlikler: z.array(z.object({ id: kim, alan: z.enum(["turkce", "sanat", "matematik", "oyun", "fen", "diger"]), ad: s(200), yap: s(3000) })).max(12), malzeme: s(3000), hedef: s(3000), soru: s(3000) })).length(5) }),
  z.object({ t: z.literal("paket"), ...ortak, alt: s(300) }),
]) as never;
export const bolum = (baslik: string, tur: Bolum["tur"], icerik: string | string[]): Bolum => ({ id: kid(), baslik, tur, icerik: Array.isArray(icerik) ? icerik.join("\n") : icerik });
export { buyult };
