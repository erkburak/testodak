import { z } from "zod";
const t = (n: number) => z.string().max(n);
const satir = z.object({ id: t(40), tur: z.enum(["kurum", "ad", "bilgi", "ogretmen", "serbest"]), metin: t(200).default(""), boy: z.number().min(6).max(30), kalin: z.boolean(), hiza: z.enum(["sol", "orta", "sag"]) });
export type Satir = z.infer<typeof satir>;
/** Okulların alışılmış yazılı başlığı; metin elle değiştirilmediyse parçalarından kurulur. */
const resmi = z.object({ yil: t(20).default(""), sinif: t(40).default(""), donem: z.number().int().min(0).max(2).default(1), no: z.number().int().min(0).max(20).default(1), tur: t(60).default("Çoktan Seçmeli Test"), boy: z.number().min(7).max(20).default(11), metin: t(500).nullable().default(null) });
export type Resmi = z.infer<typeof resmi>;
/** Kâğıtta milimetre olarak seçilebilen soru boşlukları. */
export const BOSLUKLAR = [15, 20, 25, 30, 35, 40, 45, 50];
export const boslukMm = z.number().int().refine((n) => BOSLUKLAR.includes(n), "Boşluk 15 ile 50 mm arasında, 5’in katı olmalı.");
/** Kâğıdın başlığı. baslik ve alanlar boşsa eski sınavların bilinen düzeni kullanılır. */
export const baslikAyar = z.object({
  kurum: t(160).default(""), ogretmen: t(120).default(""), baslik: z.array(satir).max(10).nullable().default(null), alanlar: z.array(z.object({ ad: t(40), en: z.number().min(0.5).max(6) })).max(8).nullable().default(null),
  baslikStil: z.enum(["resmi", "cizgi", "kutu", "sade"]).default("cizgi"), resmi: resmi.nullable().default(null), kapanis: t(300).default(""), imza: z.boolean().default(false),
});
export type BaslikAyar = z.infer<typeof baslikAyar>;
export const examSettings = baslikAyar.extend({
  kagit: z.enum(["A4", "A5"]).default("A4"), yon: z.enum(["dikey", "yatay"]).default("dikey"), sutun: z.number().int().min(1).max(3).default(2), sutunCizgisi: z.boolean().default(true),
  logo: z.boolean().default(false),
  alanAd: z.boolean().default(true), alanSinif: z.boolean().default(true), alanNo: z.boolean().default(true), alanTarih: z.boolean().default(true), alanPuan: z.boolean().default(true),
  sureGoster: z.boolean().default(true), puanGoster: z.boolean().default(false), sayfaNo: z.boolean().default(true), ustBilgi: t(160).default(""), altBilgi: t(160).default(""), filigran: t(60).default(""), aciklama: t(1000).default(""),
  font: z.enum(["NotoSans", "NotoSerif", "Nunito"]).default("NotoSans"), punto: z.number().min(7).max(16).default(10), aralik: z.number().min(4).max(240).default(16), /* boşluk: mm. Boşsa eski sınavın punto cinsinden aralığı geçerlidir. */ bosluk: boslukMm.nullable().default(null), bosluklar: z.record(z.string().max(40), boslukMm).refine((o) => Object.keys(o).length <= 400, "Çok fazla soru boşluğu var.").default({}), kenar: z.number().min(18).max(80).default(36),
  numaraYenile: z.boolean().default(true), cevapAnahtari: z.boolean().default(true), karisikSoru: z.boolean().default(true), karisikSik: z.boolean().default(true),
});
export type ExamSettings = z.infer<typeof examSettings>;
export const FONTS = { NotoSans: "Noto Sans (düz)", NotoSerif: "Noto Serif (tırnaklı)", Nunito: "Nunito (yuvarlak, küçük sınıflar)" };
export const defaults = () => examSettings.parse({});
export const yeniBaslik = (): Satir[] => [{ id: "kurum", tur: "kurum", metin: "", boy: 11, kalin: true, hiza: "orta" }, { id: "ad", tur: "ad", metin: "", boy: 14, kalin: true, hiza: "orta" }, { id: "bilgi", tur: "bilgi", metin: "", boy: 9, kalin: false, hiza: "orta" }, { id: "ogretmen", tur: "ogretmen", metin: "", boy: 9, kalin: false, hiza: "orta" }];
export const yeniAlanlar = () => ["AD-SOYAD", "PUAN", "NUMARA"].map((ad) => ({ ad, en: 1 }));
/** İçinde bulunulan eğitim yılı ve dönem; ağustosta yeni yıl, şubatta ikinci dönem başlar. */
export function yeniResmi(d = new Date()): Resmi { const [y, a] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit" }).format(d).split("-").map(Number), b = a >= 8 ? y : y - 1; return resmi.parse({ yil: `${b} - ${b + 1}`, donem: a >= 8 || a === 1 ? 1 : 2 }); }
/** Yeni kâğıdın başlığı: öğretmenin kaydettiği başlık, yılı ve dönemi güncellenerek; yoksa resmî biçim. */
export function acilisBasligi(kayit: unknown, kurum: string, ogretmen: string, d?: Date): BaslikAyar {
  const p = baslikAyar.safeParse({ kurum, ogretmen, ...((kayit as object | null) ?? {}) }), x = p.success ? p.data : baslikAyar.parse({ kurum, ogretmen }), y = yeniResmi(d);
  if (!x.resmi) return { ...x, baslikStil: "resmi", resmi: y, baslik: x.baslik ?? yeniBaslik(), alanlar: yeniAlanlar() };
  return { ...x, resmi: { ...x.resmi, yil: y.yil, donem: y.donem, metin: x.resmi.metin?.replace(/20\d\d\s*[-–/]\s*20\d\d/, y.yil) ?? null } };
}
/** "2026 - 2027 EĞİTİM - ÖĞRETİM YILI … SINIFI … DERSİ 1. DÖNEM 1. … SINAVI SORULARI" */
export function resmiMetin(s: Pick<BaslikAyar, "kurum" | "resmi">, k: Pick<Kunye, "grade" | "subject">) {
  const r = s.resmi ?? yeniResmi(); if (r.metin !== null) return r.metin.toLocaleUpperCase("tr");
  const sinif = (r.sinif.trim() || (k.grade ? `${k.grade}.` : "")).replace(/\s*sınıfı?$/iu, ""), tur = r.tur.trim().replace(/\s*sınavı?$/iu, "");
  return [r.yil.trim() && `${r.yil.trim()} eğitim - öğretim yılı`, s.kurum.trim(), sinif && `${sinif} sınıfı`, k.subject?.trim() && `${k.subject.trim()} dersi`, r.donem && `${r.donem}.\u00a0dönem`, [r.no && `${r.no}.`, tur, "sınavı"].filter(Boolean).join(" ").replace(/^(\d+\.) /, "$1\u00a0"), "soruları"].filter(Boolean).join(" ").toLocaleUpperCase("tr");
}
export const satirlar = (s: Pick<ExamSettings, "baslik" | "punto">): Satir[] => s.baslik ?? yeniBaslik().slice(0, 3).map((x, i) => ({ ...x, boy: Math.min(30, Math.max(6, Math.round(s.punto * [1.05, 1.35, 0.9][i] * 10) / 10)) }));
export const alanlar = (s: Pick<ExamSettings, "alanlar"> & Partial<ExamSettings>) => s.alanlar ?? ([[s.alanAd, "Adı Soyadı", 3], [s.alanSinif, "Sınıfı", 1.1], [s.alanNo, "No", 1], [s.alanTarih, "Tarih", 1.4], [s.alanPuan, "Puan", 1]] as const).filter((x) => x[0] !== false).map((x) => ({ ad: x[1] as string, en: x[2] as number }));
export interface Kunye { title: string; grade: number | null; subject: string | null; duration: number | null }
/** Başlık satırının kâğıda basılacak metni; düzenleyici ve PDF aynı metni gösterir. */
export function satirMetni(x: Satir, s: Pick<ExamSettings, "kurum" | "ogretmen" | "baslik"> & { sureGoster?: boolean }, k: Kunye) {
  if (x.tur === "serbest") return x.metin; if (x.tur === "kurum") return s.kurum; if (x.tur === "ad") return k.title; if (x.tur === "ogretmen") return s.ogretmen;
  return [k.grade ? `${k.grade}. sınıf` : "", k.subject ?? "", s.sureGoster !== false && k.duration ? `Süre: ${k.duration} dakika` : "", s.baslik?.some((y) => y.tur === "ogretmen") ? "" : s.ogretmen].filter(Boolean).join("  •  ");
}
