import { z } from "zod";
import { api, body } from "@/lib/api";
import { dropImages } from "@/lib/belge";
import { withUser } from "@/lib/db";
import { insertQuestion, loadQuestions } from "@/lib/sorular";
export const POST = api(async (req, { user, token }) => {
  const b = await body(req, z.object({ islem: z.enum(["banka", "sil", "kopyala"]), ids: z.array(z.uuid()).min(1).max(100) })), uid = user.id;
  if (b.islem === "banka") { await withUser(uid, (tx) => tx`insert into question_bank (question_id, owner_id) select id, owner_id from questions where id in ${tx(b.ids)} on conflict do nothing`); return { ids: b.ids }; }
  if (b.islem === "sil") { const p = await withUser(uid, async (tx) => { const r = await tx`select path from question_images where question_id in ${tx(b.ids)}`; await tx`update extracted_questions set status = 'bekliyor' where question_id in ${tx(b.ids)}`; await tx`delete from questions where id in ${tx(b.ids)}`; return r.map((x) => x.path as string); }); await dropImages(token, uid, p); return; }
  return { ids: await withUser(uid, async (tx) => { const r = []; for (const q of await loadQuestions(tx, b.ids)) r.push(await insertQuestion(tx, uid, q, { source: q.source, label: q.source_label, verified: q.verified, bank: true })); return r; }) };
});
