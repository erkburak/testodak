import { z } from "zod";
const t = (n: number) => z.string().max(n);
/** Okulların alışılmış yazılı başlığı; metin elle değiştirilmediyse parçalarından kurulur. */
const resmi = z.object({ yil: t(20).default(""), sinif: t(40).default(""), donem: z.number().int().min(0).max(2).default(1), no: z.number().int().min(0).max(20).default(1), tur: t(60).default("Çoktan Seçmeli Test"), boy: z.number().min(7).max(20).default(11), metin: t(1000).nullable().default(null), /* Öğretmenin Enter'la böldüğü yerler: parça sırası * 100 + sözcük sırası */ kir: z.array(z.number().int().min(0).max(999)).max(40).default([]) });
export type Resmi = z.infer<typeof resmi>;
/** Kâğıtta milimetre olarak seçilebilen soru boşlukları; öğretmen bunların dışında özel ölçü de yazabilir. */
export const BOSLUKLAR = [15, 20, 25, 30, 35, 40, 45, 50];
export const BOSLUK_ENCOK = 200;
export const boslukMm = z.number().int("Boşluk tam sayı olmalı.").min(1, "Boşluk en az 1 mm olmalı.").max(BOSLUK_ENCOK, `Boşluk en fazla ${BOSLUK_ENCOK} mm olabilir.`);
/** Kâğıdın başlığı. Tek biçim vardır: resmî yazılı başlığı. */
export const baslikAyar = z.object({
  kurum: t(160).default(""), ogretmen: t(120).default(""), /* Üst sınırlar yalnızca kötüye kullanımı önler; taşan başlık sonraki sayfaya geçer. */ alanlar: z.array(z.object({ ad: t(80), en: z.number().min(0.5).max(6) })).max(200).nullable().default(null),
  resmi: resmi.nullable().default(null), kapanis: t(300).default(""), imza: z.boolean().default(false),
});
export type BaslikAyar = z.infer<typeof baslikAyar>;
export const examSettings = baslikAyar.extend({
  kagit: z.enum(["A4", "A5"]).default("A4"), yon: z.enum(["dikey", "yatay"]).default("dikey"), sutun: z.number().int().min(1).max(3).default(2), sutunCizgisi: z.boolean().default(true),
  logo: z.boolean().default(false),
  puanGoster: z.boolean().default(false), sayfaNo: z.boolean().default(true), ustBilgi: t(160).default(""), altBilgi: t(160).default(""), filigran: t(60).default(""), aciklama: t(1000).default(""),
  font: z.enum(["NotoSans", "NotoSerif", "Nunito"]).default("NotoSans"), punto: z.number().min(7).max(16).default(10), aralik: z.number().min(4).max(240).default(16), /* boşluk: mm. Boşsa eski sınavın punto cinsinden aralığı geçerlidir. */ bosluk: boslukMm.nullable().default(null), bosluklar: z.record(z.string().max(40), boslukMm).refine((o) => Object.keys(o).length <= 400, "Çok fazla soru boşluğu var.").default({}), kenar: z.number().min(18).max(80).default(36),
  numaraYenile: z.boolean().default(true), cevapAnahtari: z.boolean().default(true), karisikSoru: z.boolean().default(true), karisikSik: z.boolean().default(true),
});
export type ExamSettings = z.infer<typeof examSettings>;
export const FONTS = { NotoSans: "Noto Sans (düz)", NotoSerif: "Noto Serif (tırnaklı)", Nunito: "Nunito (yuvarlak, küçük sınıflar)" };
export const defaults = () => examSettings.parse({});
export const yeniAlanlar = () => ["AD-SOYAD", "PUAN", "NUMARA"].map((ad) => ({ ad, en: 1 }));
/** İçinde bulunulan eğitim yılı ve dönem; ağustosta yeni yıl, şubatta ikinci dönem başlar. */
export function yeniResmi(d = new Date()): Resmi { const [y, a] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit" }).format(d).split("-").map(Number), b = a >= 8 ? y : y - 1; return resmi.parse({ yil: `${b} - ${b + 1}`, donem: a >= 8 || a === 1 ? 1 : 2 }); }
/** Yeni kâğıdın başlığı: öğretmenin kaydettiği başlık, yılı ve dönemi güncellenerek; yoksa resmî biçim. */
export function acilisBasligi(kayit: unknown, kurum: string, ogretmen: string, d?: Date): BaslikAyar {
  const p = baslikAyar.safeParse({ kurum, ogretmen, ...((kayit as object | null) ?? {}) }), x = p.success ? p.data : baslikAyar.parse({ kurum, ogretmen }), y = yeniResmi(d);
  if (!x.resmi) return { ...x, resmi: y, alanlar: yeniAlanlar() };
  return { ...x, resmi: { ...x.resmi, yil: y.yil, donem: y.donem, metin: x.resmi.metin?.replace(/20\d\d\s*[-–/]\s*20\d\d/, y.yil) ?? null } };
}
/** "2026 - 2027 EĞİTİM - ÖĞRETİM YILI … SINIFI … DERSİ 1. DÖNEM 1. … SINAVI SORULARI" başlığının sözcükleri, geldikleri parçaya göre */
function resmiParca(s: Pick<BaslikAyar, "kurum" | "resmi">, k: Pick<Kunye, "grade" | "subject">) {
  const r = s.resmi ?? yeniResmi(), sinif = (r.sinif.trim() || (k.grade ? `${k.grade}.` : "")).replace(/\s*sınıfı?$/iu, ""), tur = r.tur.trim().replace(/\s*sınavı?$/iu, "");
  return [r.yil.trim() && `${r.yil.trim()} eğitim - öğretim yılı`, s.kurum.trim(), sinif && `${sinif} sınıfı`, k.subject?.trim() && `${k.subject.trim()} dersi`, r.donem && `${r.donem}.\u00a0dönem`, [r.no && `${r.no}.`, tur, "sınavı"].filter(Boolean).join(" ").replace(/^(\d+\.) /, "$1\u00a0"), "soruları"].flatMap((p, i) => (p ? p.toLocaleUpperCase("tr").split(/ +/).map((m, j) => ({ m, yer: i * 100 + j })) : []));
}
const SON = 699;
export function resmiMetin(s: Pick<BaslikAyar, "kurum" | "resmi">, k: Pick<Kunye, "grade" | "subject">) {
  const r = s.resmi ?? yeniResmi(); if (r.metin !== null) return r.metin.toLocaleUpperCase("tr"); const say = (y: number) => r.kir.filter((x) => x === y).length;
  return resmiParca(s, k).map((w, i) => { const n = say(w.yer); return (n ? "\n".repeat(n) : i ? " " : "") + w.m; }).join("") + "\n".repeat(say(SON));
}
/** Başlık kutusuna yazılanı işler. Yalnızca satır bölündüyse ya da birleştirildiyse başlık bilgilerden kurulmaya devam eder; sözcükler değiştiyse metin elle yazılmış sayılır. */
export function resmiYaz(s: Pick<BaslikAyar, "kurum" | "resmi">, k: Pick<Kunye, "grade" | "subject">, yazilan: string, imlec: number): { p: Partial<Resmi>; imlec: number } {
  const r = s.resmi ?? yeniResmi(), eski = resmiMetin(s, k), sade = (x: string) => x.replace(/ *\n */g, "\n"); let y = yazilan.replace(/\r/g, ""), c = imlec;
  // Satır sonu silinince iki sözcük yapışmasın.
  if (y.length === eski.length - 1 && eski[c] === "\n" && eski.slice(0, c) + eski.slice(c + 1) === y && c && c < y.length && !/\s/.test(y[c - 1]) && !/\s/.test(y[c])) { y = `${y.slice(0, c)} ${y.slice(c)}`; c++; }
  if (r.metin !== null) return { p: { metin: y.slice(0, 1000) }, imlec: c };
  const w = resmiParca(s, k), n = sade(y).replaceAll("\u00a0", " "), kir: number[] = []; let i = 0, tam = true;
  for (const [j, x] of w.entries()) { let sat = 0; while (n[i] === "\n") { kir.push(x.yer); i++; sat++; } if (!sat && j) { if (n[i] !== " ") { tam = false; break; } i++; } for (const [h, q] of x.m.split("\u00a0").entries()) { if (h) { if (n[i] !== " " && n[i] !== "\n") { tam = false; break; } if (n[i] === "\n") kir.push(x.yer); i++; } if (!n.startsWith(q, i)) { tam = false; break; } i += q.length; } if (!tam) break; }
  while (tam && n[i] === "\n") { kir.push(SON); i++; }
  if (tam && i === n.length && kir.length <= 40) { const once = sade(y.slice(0, c)); return { p: { kir }, imlec: once.length }; }
  return { p: { metin: y.slice(0, 1000) }, imlec: c };
}
export const alanlar = (s: Pick<BaslikAyar, "alanlar">) => s.alanlar ?? yeniAlanlar();
export interface Kunye { title: string; grade: number | null; subject: string | null; duration: number | null }
