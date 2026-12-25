import { z } from "zod";
import { AppError, api, body, uuid } from "@/lib/api";
import { json, withUser } from "@/lib/db";
import { examSettings } from "@/lib/sinav";
export const PATCH = api(async (req, { user, params }) => {
  const g = await body(req, z.looseObject({}));
  // Kâğıt önizlemesinde yalnızca öğretmen adı değişir.
  if (!("title" in g) && "ogretmen" in g) { const ad = z.string().trim().max(120).parse(g.ogretmen), r = await withUser(user.id, (tx) => tx`update examinations set settings = settings || ${json({ ogretmen: ad, imza: !!ad })} where id = ${uuid(params.id)}`); if (!r.count) throw new AppError("Sınav bulunamadı.", 404); return; }
  const b = z.object({ title: z.string().trim().min(1, "Sınav adı boş olamaz.").max(200), grade: z.number().int().min(1).max(12).nullable(), subject: z.string().max(120).nullable(), duration_min: z.number().int().min(1).max(600).nullable(), settings: examSettings }).parse(g);
  const r = await withUser(user.id, (tx) => tx`update examinations set title = ${b.title}, grade = ${b.grade}, subject = ${b.subject}, duration_min = ${b.duration_min}, settings = ${json(b.settings)} where id = ${uuid(params.id)}`); if (!r.count) throw new AppError("Sınav bulunamadı.", 404);
});
export const DELETE = api(async (_r, { user, params }) => { await withUser(user.id, (tx) => tx`delete from examinations where id = ${uuid(params.id)}`); });
