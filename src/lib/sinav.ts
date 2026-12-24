import { z } from "zod";
const t = (n: number) => z.string().max(n);
const satir = z.object({ id: t(40), tur: z.enum(["kurum", "ad", "bilgi", "ogretmen", "serbest"]), metin: t(200).default(""), boy: z.number().min(6).max(30), kalin: z.boolean(), hiza: z.enum(["sol", "orta", "sag"]) });
export type Satir = z.infer<typeof satir>;
/** Kâğıdın başlığı. baslik ve alanlar boşsa eski sınavların bilinen düzeni kullanılır. */
export const baslikAyar = z.object({
  kurum: t(160).default(""), ogretmen: t(120).default(""), baslik: z.array(satir).max(10).nullable().default(null), alanlar: z.array(z.object({ ad: t(40), en: z.number().min(0.5).max(6) })).max(8).nullable().default(null),
  baslikStil: z.enum(["cizgi", "kutu", "sade"]).default("cizgi"), kapanis: t(300).default(""), imza: z.boolean().default(false),
});
export type BaslikAyar = z.infer<typeof baslikAyar>;
export const examSettings = baslikAyar.extend({
  kagit: z.enum(["A4", "A5"]).default("A4"), yon: z.enum(["dikey", "yatay"]).default("dikey"), sutun: z.number().int().min(1).max(3).default(2), sutunCizgisi: z.boolean().default(true),
  logo: z.boolean().default(false),
  alanAd: z.boolean().default(true), alanSinif: z.boolean().default(true), alanNo: z.boolean().default(true), alanTarih: z.boolean().default(true), alanPuan: z.boolean().default(true),
  sureGoster: z.boolean().default(true), puanGoster: z.boolean().default(false), sayfaNo: z.boolean().default(true), ustBilgi: t(160).default(""), altBilgi: t(160).default(""), filigran: t(60).default(""), aciklama: t(1000).default(""),
  font: z.enum(["NotoSans", "NotoSerif", "Nunito"]).default("NotoSans"), punto: z.number().min(7).max(16).default(10), aralik: z.number().min(4).max(240).default(16), kenar: z.number().min(18).max(80).default(36),
  numaraYenile: z.boolean().default(true), cevapAnahtari: z.boolean().default(true), karisikSoru: z.boolean().default(true), karisikSik: z.boolean().default(true),
});
export type ExamSettings = z.infer<typeof examSettings>;
export const FONTS = { NotoSans: "Noto Sans (düz)", NotoSerif: "Noto Serif (tırnaklı)", Nunito: "Nunito (yuvarlak, küçük sınıflar)" };
export const defaults = () => examSettings.parse({});
export const yeniBaslik = (): Satir[] => [{ id: "kurum", tur: "kurum", metin: "", boy: 11, kalin: true, hiza: "orta" }, { id: "ad", tur: "ad", metin: "", boy: 14, kalin: true, hiza: "orta" }, { id: "bilgi", tur: "bilgi", metin: "", boy: 9, kalin: false, hiza: "orta" }, { id: "ogretmen", tur: "ogretmen", metin: "", boy: 9, kalin: false, hiza: "orta" }];
export const satirlar = (s: Pick<ExamSettings, "baslik" | "punto">): Satir[] => s.baslik ?? yeniBaslik().slice(0, 3).map((x, i) => ({ ...x, boy: Math.min(30, Math.max(6, Math.round(s.punto * [1.05, 1.35, 0.9][i] * 10) / 10)) }));
export const alanlar = (s: Pick<ExamSettings, "alanlar"> & Partial<ExamSettings>) => s.alanlar ?? ([[s.alanAd, "Adı Soyadı", 3], [s.alanSinif, "Sınıfı", 1.1], [s.alanNo, "No", 1], [s.alanTarih, "Tarih", 1.4], [s.alanPuan, "Puan", 1]] as const).filter((x) => x[0] !== false).map((x) => ({ ad: x[1] as string, en: x[2] as number }));
export interface Kunye { title: string; grade: number | null; subject: string | null; duration: number | null }
/** Başlık satırının kâğıda basılacak metni; düzenleyici ve PDF aynı metni gösterir. */
export function satirMetni(x: Satir, s: Pick<ExamSettings, "kurum" | "ogretmen" | "baslik"> & { sureGoster?: boolean }, k: Kunye) {
  if (x.tur === "serbest") return x.metin; if (x.tur === "kurum") return s.kurum; if (x.tur === "ad") return k.title; if (x.tur === "ogretmen") return s.ogretmen;
  return [k.grade ? `${k.grade}. sınıf` : "", k.subject ?? "", s.sureGoster !== false && k.duration ? `Süre: ${k.duration} dakika` : "", s.baslik?.some((y) => y.tur === "ogretmen") ? "" : s.ogretmen].filter(Boolean).join("  •  ");
}
