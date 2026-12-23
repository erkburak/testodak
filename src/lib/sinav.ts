import { z } from "zod";
const t = (n: number) => z.string().max(n);
export const examSettings = z.object({
  kagit: z.enum(["A4", "A5"]).default("A4"), yon: z.enum(["dikey", "yatay"]).default("dikey"), sutun: z.number().int().min(1).max(3).default(2), sutunCizgisi: z.boolean().default(true),
  kurum: t(160).default(""), ogretmen: t(120).default(""), logo: z.boolean().default(false),
  alanAd: z.boolean().default(true), alanSinif: z.boolean().default(true), alanNo: z.boolean().default(true), alanTarih: z.boolean().default(true), alanPuan: z.boolean().default(true),
  sureGoster: z.boolean().default(true), puanGoster: z.boolean().default(false), sayfaNo: z.boolean().default(true), ustBilgi: t(160).default(""), altBilgi: t(160).default(""), filigran: t(60).default(""), aciklama: t(1000).default(""),
  font: z.enum(["NotoSans", "NotoSerif", "Nunito"]).default("NotoSans"), punto: z.number().min(7).max(16).default(10), aralik: z.number().min(4).max(240).default(16), kenar: z.number().min(18).max(80).default(36),
  numaraYenile: z.boolean().default(true), cevapAnahtari: z.boolean().default(true), karisikSoru: z.boolean().default(true), karisikSik: z.boolean().default(true),
});
export type ExamSettings = z.infer<typeof examSettings>;
export const FONTS = { NotoSans: "Noto Sans (düz)", NotoSerif: "Noto Serif (tırnaklı)", Nunito: "Nunito (yuvarlak, küçük sınıflar)" };
export const defaults = () => examSettings.parse({});
