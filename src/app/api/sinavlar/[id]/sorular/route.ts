import { z } from "zod";
import { AppError, api, body, uuid } from "@/lib/api";
import { dropImages } from "@/lib/belge";
import { withUser } from "@/lib/db";
import { soruSiniri } from "@/lib/kullanim";
import { loadExam } from "@/lib/sinav-veri";
import { bosaCikanlar } from "@/lib/sorular";
const item = z.object({ id: z.uuid(), points: z.number().min(0).max(1000), fixed: z.boolean(), group_key: z.string().max(40).nullable() });
/** Soru listesini bütünüyle yazar. Liste değişirse eski kitapçıklar geçersizdir ve silinir. */
export const PUT = api(async (req, { user, params, token }) => {
  const id = uuid(params.id), { items } = await body(req, z.object({ items: z.array(item).max(200, "Bir sınavda en fazla 200 soru olabilir.") })); if (new Set(items.map((i) => i.id)).size !== items.length) throw new AppError("Aynı soru sınava iki kez eklenemez.");
  const { sinav, yol } = await withUser(user.id, async (tx) => {
    const [e] = await tx`select id from examinations where id = ${id} for update`; if (!e) throw new AppError("Sınav bulunamadı.", 404);
    const old = await tx`select question_id as id, fixed, group_key from examination_questions where exam_id = ${id} order by position`, sig = (l: readonly { id?: string; fixed?: boolean; group_key?: string | null }[]) => JSON.stringify(l.map((i) => [i.id, i.fixed, i.group_key]));
    soruSiniri(user, items.length, old.length); await tx`delete from examination_questions where exam_id = ${id}`;
    if (items.length) await tx`insert into examination_questions ${tx(items.map((i, n) => ({ exam_id: id, question_id: i.id, owner_id: user.id, position: n, points: i.points, fixed: i.fixed, group_key: i.group_key })))}`;
    if (sig(old as never) !== sig(items)) await tx`delete from examination_booklets where exam_id = ${id}`; await tx`update examinations set updated_at = now() where id = ${id}`;
    const kalan = new Set(items.map((i) => i.id)), yol = await bosaCikanlar(tx, old.map((q) => q.id as string).filter((q) => !kalan.has(q))); return { sinav: await loadExam(tx, id), yol };
  });
  await dropImages(token, user.id, yol); return sinav;
});
