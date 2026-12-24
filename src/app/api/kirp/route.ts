import { z } from "zod";
import { api, body, limit } from "@/lib/api";
import { withUser } from "@/lib/db";
import { createExamTx } from "@/lib/sinav-veri";
import { baslikAyar, boslukMm } from "@/lib/sinav";
import { insertQuestion } from "@/lib/sorular";
import { LABELS, questionInput } from "@/lib/soru";
const oran = z.number().min(0).max(1), input = z.object({
  title: z.string().trim().min(1, "Sınav adı yazın.").max(200), grade: z.number().int().min(1).max(12).nullable(), subject: z.string().trim().max(120).nullable(), duration: z.number().int().min(1).max(600).nullable(),
  klasik: z.boolean(), sik: z.number().int().min(3).max(5), baslik: baslikAyar, sutun: z.number().int().min(1).max(3), bosluk: boslukMm.default(15),
  sorular: z.array(z.object({ path: z.string().max(300), w: z.number().int().positive().max(20000), h: z.number().int().positive().max(40000), num: z.object({ x: oran, y: oran, w: oran, h: oran }).nullable(), body: z.string().max(8000), label: z.string().max(240), answer: z.enum(LABELS).nullable(), grup: z.string().max(160).nullable().default(null), bosluk: boslukMm.nullable().default(null) })).min(1, "En az bir soru işaretleyin.").max(200, "Bir sınavda en fazla 200 soru olabilir."),
});
/** Kırpılan sorular ve sınav tek işlemde kaydedilir: sınav açılamazsa bankada sahipsiz soru kalmaz. */
export const POST = api(async (req, { user }) => {
  const b = await body(req, input); await limit(`kirp:${user.id}`, 40, 3600, "Bir saatte en fazla 40 kâğıt oluşturabilirsiniz.");
  return { id: await withUser(user.id, async (tx) => {
    const ids: string[] = [];
    for (const q of b.sorular) ids.push(await insertQuestion(tx, user.id, questionInput.parse({ type: b.klasik ? "acik_uclu" : "coktan_secmeli", body: q.body, answer: b.klasik ? "" : q.answer ?? "", options: b.klasik ? [] : LABELS.slice(0, b.sik).map((label) => ({ label, body: "" })), grade: b.grade, subject: b.subject, use_image: true, extra: q.num ? { numara: q.num } : {}, images: [{ path: q.path, width: q.w, height: q.h, kind: "orijinal" }] }), { source: "pdf", label: q.label, bank: true }));
    // Ortak metne bağlı sorular kitapçıklarda birbirinden ayrılmaz.
    const groups = new Map<string, string>(); b.sorular.forEach((q, i) => { if (q.grup && (b.sorular[i - 1]?.grup === q.grup || b.sorular[i + 1]?.grup === q.grup)) groups.set(ids[i], q.grup); });
    return createExamTx(tx, user, { title: b.title, grade: b.grade, subject: b.subject, duration: b.duration, ids, groups, settings: { ...b.baslik, sutun: b.sutun, bosluk: b.bosluk, bosluklar: Object.fromEntries(b.sorular.flatMap((q, i) => (q.bosluk ? [[ids[i], q.bosluk]] : []))) } });
  }) };
});
