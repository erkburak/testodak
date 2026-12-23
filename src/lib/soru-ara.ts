import "server-only";
import { z } from "zod";
import { withUser } from "./db";
import { loadQuestions } from "./sorular";
const e = <T extends z.ZodType>(s: T) => z.preprocess((v) => (v === "" || v == null ? undefined : v), s.optional());
export const searchParams = z.object({ q: e(z.string().max(200)), sinif: e(z.coerce.number().int()), ders: e(z.string().max(120)), konu: e(z.string().max(200)), zorluk: e(z.enum(["kolay", "orta", "zor"])), tur: e(z.string().max(30)), kaynak: e(z.enum(["elle", "pdf", "ai"])), kazanim: e(z.string().max(200)), sayfa: z.preprocess((v) => v || 1, z.coerce.number().int().min(1).max(1000)) });
export const PAGE = 20;
export async function searchQuestions(uid: string, p: z.infer<typeof searchParams>) {
  return withUser(uid, async (tx) => {
    const like = (s: string) => `%${s.replace(/[\\%_]/g, "\\$&")}%`;
    const w = tx`from question_bank b join questions q on q.id = b.question_id where b.owner_id = ${uid}
      ${p.q ? tx`and (q.body ilike ${like(p.q)} or q.topic ilike ${like(p.q)} or q.objective ilike ${like(p.q)} or q.source_label ilike ${like(p.q)})` : tx``} ${p.sinif ? tx`and q.grade = ${p.sinif}` : tx``} ${p.ders ? tx`and q.subject = ${p.ders}` : tx``}
      ${p.konu ? tx`and (q.topic ilike ${like(p.konu)} or q.subtopic ilike ${like(p.konu)})` : tx``} ${p.kazanim ? tx`and q.objective ilike ${like(p.kazanim)}` : tx``} ${p.zorluk ? tx`and q.difficulty = ${p.zorluk}` : tx``} ${p.tur ? tx`and q.type = ${p.tur}` : tx``} ${p.kaynak ? tx`and q.source = ${p.kaynak}` : tx``}`;
    const [c] = await tx`select count(*)::int as n ${w}`, ids = await tx`select q.id ${w} order by b.added_at desc, q.id limit ${PAGE} offset ${(p.sayfa - 1) * PAGE}`;
    return { total: c.n as number, items: await loadQuestions(tx, ids.map((r) => r.id)) };
  });
}
