import { z } from "zod";
import { baslikAyar, boslukMm } from "./sinav";
import { LABELS } from "./soru";
/** Kâğıt oluşturma penceresindeki seçimler; oturum boyunca ve taslakta hatırlanır. */
export const kagitAyar = z.object({
  title: z.string().max(200), grade: z.number().int().min(1).max(12).nullable(), subject: z.string().max(120).nullable(), duration: z.number().int().min(1).max(600).nullable(),
  sutun: z.number().int().min(1).max(3), grup: z.number().int().min(1).max(4), form: z.boolean(), bas: baslikAyar,
});
export type KagitAyar = z.infer<typeof kagitAyar>;
const sayi = z.number().min(-1e5).max(1e5), kutu = z.object({ x: sayi, y: sayi, w: sayi, h: sayi }), yol = z.string().max(300), boy = z.number().int().positive().max(40000);
const kat = z.object({
  ham: yol, taban: yol, w: boy, h: boy, ust: sayi, alt: sayi, num: kutu.nullable(), temiz: z.boolean(),
  cizgiler: z.array(z.object({ n: z.array(sayi).max(20000), kal: sayi, renk: z.string().max(30) })).max(2000),
  yazilar: z.array(z.object({ id: z.string().max(60), x: sayi, y: sayi, metin: z.string().max(5000), font: z.string().max(40), boy: sayi, kalin: z.boolean(), italik: z.boolean(), renk: z.string().max(30), zemin: z.boolean() })).max(300),
});
export const taslakDoc = z.object({
  ayar: kagitAyar, klasik: z.boolean(), sik: z.number().int().min(3).max(5), toplu: boslukMm.nullable(), sinav: z.uuid().nullable(),
  docs: z.array(z.object({ id: z.string().max(60), name: z.string().max(300), size: z.number().min(0) })).max(100),
  sorular: z.array(z.object({
    id: z.string().max(60), path: yol, w: boy, h: boy, num: kutu.nullable(), body: z.string().max(8000), label: z.string().max(240), answer: z.enum(LABELS).nullable(),
    parts: z.array(z.object({ doc: z.string().max(60), page: z.number().int().min(1).max(20000), box: kutu })).max(50),
    aday: z.string().max(200).optional(), grup: z.string().max(160).nullish(), ortak: z.boolean().optional(), kontrol: z.boolean().optional(), bosluk: boslukMm.nullish(), kat: kat.optional(),
  })).min(1, "Taslak için en az bir soru işaretleyin.").max(200, "Bir sınavda en fazla 200 soru olabilir."),
});
export const GORSEL_YOK = "Bazı soru görselleri bulunamadı.";
export type TaslakDoc = z.infer<typeof taslakDoc>;
export const taslakYollari = (d: TaslakDoc) => [...new Set(d.sorular.flatMap((q) => [q.path, ...(q.kat ? [q.kat.ham, q.kat.taban] : [])]))];
