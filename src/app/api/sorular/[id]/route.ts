import { z } from "zod";
import { api, body, uuid } from "@/lib/api";
import { dropImages } from "@/lib/belge";
import { withUser } from "@/lib/db";
import { updateQuestion } from "@/lib/sorular";
import { questionInput } from "@/lib/soru";
export const PATCH = api(async (req, { user, params }) => { const b = await body(req, z.object({ question: questionInput, verified: z.enum(["yok", "uyumlu", "supheli"]).optional() })); await withUser(user.id, (tx) => updateQuestion(tx, user.id, uuid(params.id), b.question, b.verified ?? "yok")); });
export const DELETE = api(async (_r, { user, params, token }) => {
  const id = uuid(params.id), imgs = await withUser(user.id, async (tx) => { const r = await tx`select path from question_images where question_id = ${id}`; await tx`update extracted_questions set status = 'bekliyor' where question_id = ${id}`; await tx`delete from questions where id = ${id}`; return r.map((x) => x.path as string); });
  await dropImages(token, user.id, imgs);
});
