import { z } from "zod";
import { AppError, api, body, uuid } from "@/lib/api";
import { dropImages } from "@/lib/belge";
import { json, withUser } from "@/lib/db";
import { examSettings } from "@/lib/sinav";
import { bosaCikanlar } from "@/lib/sorular";
export const PATCH = api(async (req, { user, params }) => {
  const g = await body(req, z.looseObject({}));
  // Kâğıt önizlemesinde yalnızca öğretmen adı değişir.
  if (!("title" in g) && "ogretmen" in g) { const ad = z.string().trim().max(120).parse(g.ogretmen), r = await withUser(user.id, (tx) => tx`update examinations set settings = settings || ${json({ ogretmen: ad, imza: !!ad })} where id = ${uuid(params.id)}`); if (!r.count) throw new AppError("Sınav bulunamadı.", 404); return; }
  const b = z.object({ title: z.string().trim().min(1, "Sınav adı boş olamaz.").max(200), grade: z.number().int().min(1).max(12).nullable(), subject: z.string().max(120).nullable(), duration_min: z.number().int().min(1).max(600).nullable(), settings: examSettings }).parse(g);
  const r = await withUser(user.id, (tx) => tx`update examinations set title = ${b.title}, grade = ${b.grade}, subject = ${b.subject}, duration_min = ${b.duration_min}, settings = ${json(b.settings)} where id = ${uuid(params.id)}`); if (!r.count) throw new AppError("Sınav bulunamadı.", 404);
});
/** Sınavla birlikte, başka sınavda geçmeyen soruları ve görselleri de silinir. */
export const DELETE = api(async (_r, { user, params, token }) => {
  const id = uuid(params.id), yol = await withUser(user.id, async (tx) => { const q = await tx`select question_id as id from examination_questions where exam_id = ${id}`; await tx`delete from examinations where id = ${id}`; return bosaCikanlar(tx, q.map((x) => x.id)); });
  await dropImages(token, user.id, yol);
});
