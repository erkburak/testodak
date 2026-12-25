import { z } from "zod";
import { api, body, limit } from "@/lib/api";
import { dropImages, gorselleriDogrula } from "@/lib/belge";
import { withUser } from "@/lib/db";
import { createExam, loadExam, yenileExam, yenilenebilir } from "@/lib/sinav-veri";
import { baslikAyar, boslukMm } from "@/lib/sinav";
import { insertQuestion, updateQuestion } from "@/lib/sorular";
import { LABELS, questionInput } from "@/lib/soru";
const oran = z.number().min(0).max(1), input = z.object({
  title: z.string().trim().min(1, "Sınav adı yazın.").max(200), grade: z.number().int().min(1).max(12).nullable(), subject: z.string().trim().max(120).nullable(), duration: z.number().int().min(1).max(600).nullable(),
  klasik: z.boolean(), sik: z.number().int().min(3).max(5), baslik: baslikAyar, sutun: z.number().int().min(1).max(3), bosluk: boslukMm.default(15), /* Aynı çalışmadan daha önce hazırlanan sınav: yenisi açılmaz, o güncellenir. */ sinav: z.uuid().nullable().default(null),
  sorular: z.array(z.object({ path: z.string().max(300), w: z.number().int().positive().max(20000), h: z.number().int().positive().max(40000), num: z.object({ x: oran, y: oran, w: oran, h: oran }).nullable(), body: z.string().max(8000), label: z.string().max(240), answer: z.enum(LABELS).nullable(), grup: z.string().max(160).nullable().default(null), bosluk: boslukMm.nullable().default(null) })).min(1, "En az bir soru işaretleyin.").max(200, "Bir sınavda en fazla 200 soru olabilir."),
});
/** Kırpılan sorular ve sınav tek işlemde kaydedilir: sınav açılamazsa sahipsiz soru kalmaz. */
export const POST = api(async (req, { user, token }) => {
  const b = await body(req, input); await limit(`kirp:${user.id}`, 40, 3600, "Bir saatte en fazla 40 kâğıt oluşturabilirsiniz.");
  await gorselleriDogrula(user.id, b.sorular.map((q) => q.path));
  const { id, yol } = await withUser(user.id, async (tx) => {
    const ids: string[] = [], yenile = !!b.sinav && await yenilenebilir(tx, b.sinav), eski = new Map(yenile ? (await loadExam(tx, b.sinav!)).items.flatMap(({ q }) => q.images.filter((i) => i.kind === "orijinal").slice(0, 1).map((i) => [i.path, q] as const)) : []);
    for (const q of b.sorular) {
      // Görseli değişmeyen soru yeniden açılmaz; öğretmenin sınav editöründe eklediği bilgiler durur.
      const o = eski.get(q.path); if (o) { eski.delete(q.path); await updateQuestion(tx, user.id, o.id, questionInput.parse({ ...o, type: b.klasik ? "acik_uclu" : "coktan_secmeli", answer: b.klasik ? "" : q.answer ?? "", options: b.klasik ? [] : LABELS.slice(0, b.sik).map((label) => ({ label, body: o.options.find((x) => x.label === label)?.body ?? "" })), grade: b.grade, subject: b.subject })); ids.push(o.id); continue; }
      ids.push(await insertQuestion(tx, user.id, questionInput.parse({ type: b.klasik ? "acik_uclu" : "coktan_secmeli", body: q.body, answer: b.klasik ? "" : q.answer ?? "", options: b.klasik ? [] : LABELS.slice(0, b.sik).map((label) => ({ label, body: "" })), grade: b.grade, subject: b.subject, use_image: true, extra: q.num ? { numara: q.num } : {}, images: [{ path: q.path, width: q.w, height: q.h, kind: "orijinal" }] }), { source: "pdf", label: q.label }));
    }
    // Ortak metne bağlı sorular kitapçıklarda birbirinden ayrılmaz.
    const groups = new Map<string, string>(); b.sorular.forEach((q, i) => { if (q.grup && (b.sorular[i - 1]?.grup === q.grup || b.sorular[i + 1]?.grup === q.grup)) groups.set(ids[i], q.grup); });
    const v = { title: b.title, grade: b.grade, subject: b.subject, duration: b.duration, ids, groups, settings: { ...b.baslik, sutun: b.sutun, bosluk: b.bosluk, bosluklar: Object.fromEntries(b.sorular.flatMap((q, i) => (q.bosluk ? [[ids[i], q.bosluk]] : []))) } };
    return yenile ? { id: b.sinav!, yol: await yenileExam(tx, user, b.sinav!, v) } : { id: await createExam(tx, user, v), yol: [] };
  });
  await dropImages(token, user.id, yol); return { id };
});
