import { z } from "zod";
export const TYPES = { coktan_secmeli: "Çoktan seçmeli", dogru_yanlis: "Doğru / Yanlış", bosluk_doldurma: "Boşluk doldurma", eslestirme: "Eşleştirme", kisa_cevap: "Kısa cevap", acik_uclu: "Açık uçlu" } as const;
export const DIFFS = { kolay: "Kolay", orta: "Orta", zor: "Zor" } as const;
export const SOURCES = { elle: "Elle yazıldı", pdf: "PDF'ten alındı", ai: "AI ile üretildi" } as const;
export type QType = keyof typeof TYPES;
export const LABELS = ["A", "B", "C", "D", "E"] as const;
export const GRADES = Array.from({ length: 12 }, (_, i) => i + 1);
const txt = (n: number) => z.string().trim().max(n);
const opt = (n: number) => txt(n).nullish().transform((v) => v || null);
export const chartSchema = z.object({ tur: z.enum(["sutun", "cizgi", "pasta"]), baslik: txt(120), etiketler: z.array(txt(40)).min(1).max(12), degerler: z.array(z.number().finite()).min(1).max(12) }).refine((g) => g.etiketler.length === g.degerler.length, "Grafikte her etiketin bir değeri olmalı.");
export const extraSchema = z.object({
  tablo: z.array(z.array(txt(200)).min(1).max(8)).min(1).max(15).optional(), grafik: chartSchema.optional(),
  eslestirme: z.array(z.object({ sol: txt(300), sag: txt(300) })).min(2).max(10).optional(),
  /** Orijinal görselde soru numarasının yeri (0-1 oranında); sınavda yeni numara buraya yazılır. */
  numara: z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() }).optional(),
});
export type Extra = z.infer<typeof extraSchema>;
export type Chart = z.infer<typeof chartSchema>;
export const questionInput = z.object({
  type: z.enum(Object.keys(TYPES) as [QType, ...QType[]]), body: txt(8000), options: z.array(z.object({ label: z.enum(LABELS), body: txt(2000) })).max(5).default([]),
  answer: txt(2000).default(""), explanation: txt(6000).default(""), extra: extraSchema.default({}),
  grade: z.number().int().min(1).max(12).nullish().transform((v) => v ?? null), subject: opt(120), topic: opt(200), subtopic: opt(200), objective: opt(600), objective_id: z.uuid().nullish().transform((v) => v ?? null),
  difficulty: z.enum(["kolay", "orta", "zor"]).default("orta"), use_image: z.boolean().default(false),
  images: z.array(z.object({ path: z.string().max(300), width: z.number().int().positive(), height: z.number().int().positive(), kind: z.enum(["orijinal", "ek", "ortak"]) })).max(8).default([]),
});
export type QuestionInput = z.infer<typeof questionInput>;
export interface Question extends QuestionInput { id: string; source: keyof typeof SOURCES; source_label: string | null; verified: "yok" | "uyumlu" | "supheli"; in_bank: boolean; created_at: string }

/** Kaydetmeden önce öğretmene gösterilecek eksikler. */
export function questionIssues(q: Pick<QuestionInput, "type" | "body" | "options" | "answer" | "extra" | "use_image">): string[] {
  const e: string[] = [];
  if (!q.body.trim() && !q.use_image) e.push("Soru metni boş.");
  if (q.type === "coktan_secmeli") {
    if (!q.use_image) { if (q.options.length < 2) e.push("En az iki şık gerekli."); if (q.options.some((o) => !o.body.trim())) e.push("Boş bırakılmış şık var."); }
    if (!q.answer) e.push("Doğru şık seçilmedi."); else if (q.options.length && !q.options.some((o) => o.label === q.answer)) e.push("Doğru şık, şıklar arasında yok.");
  }
  if (q.type === "dogru_yanlis" && !["Doğru", "Yanlış"].includes(q.answer)) e.push("Doğru ya da Yanlış seçilmedi.");
  if (q.type === "eslestirme" && !(q.extra.eslestirme?.length)) e.push("Eşleştirme satırları eksik.");
  return e;
}
export const ISTANBUL = (d: string | Date, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }) => new Date(d).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", ...o });
