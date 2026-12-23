import { z } from "zod";
import { AppError, api, body, uuid } from "@/lib/api";
import { withUser } from "@/lib/db";
import { checkWindow, finish, hashPassword, ownOnline, passwordSchema, windowSchema } from "@/lib/online";
import { monitor } from "@/lib/online-izle";
export const GET = api(async (_r, { user, params }) => withUser(user.id, (tx) => monitor(tx, uuid(params.id))));
export const PATCH = api(async (req, { user, params }) => {
  const id = uuid(params.id), b = await body(req, z.discriminatedUnion("islem", [z.object({ islem: z.literal("kapat") }), windowSchema.extend({ islem: z.literal("ayar"), password: passwordSchema.nullable().optional() })]));
  return withUser(user.id, async (tx) => {
    await tx`select 1 from online_examinations where id = ${id} for update`; const o = await ownOnline(tx, id);
    if (b.islem === "kapat") { await tx`update online_examinations set status = 'kapali', updated_at = now() where id = ${id}`; for (const p of await tx`select id from examination_participants where online_exam_id = ${id} and finished_at is null for update`) await finish(tx, o, p.id, "ogretmen"); }
    else { if (!user.limits.online && o.status === "kapali") throw new AppError("Online sınav Öğretmen Pro planında kullanılabilir.", 402); checkWindow(b);
      await tx`update online_examinations set status = 'yayinda', starts_at = ${b.starts_at}, ends_at = ${b.ends_at}, duration_min = ${b.duration_min}, show_result = ${b.show_result}, updated_at = now() where id = ${id}`;
      if (b.password !== undefined) await tx`update online_examinations set password_hash = ${b.password ? hashPassword(b.password) : null} where id = ${id}`; }
    return monitor(tx, id);
  });
});
export const DELETE = api(async (_r, { user, params }) => { const r = await withUser(user.id, (tx) => tx`delete from online_examinations where id = ${uuid(params.id)}`); if (!r.count) throw new AppError("Online sınav bulunamadı.", 404); });
