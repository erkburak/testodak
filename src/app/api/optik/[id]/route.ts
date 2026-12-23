import { z } from "zod";
import { AppError, api, body, uuid } from "@/lib/api";
import { json, withUser } from "@/lib/db";
import { formHead, loadForm, saveResults } from "@/lib/optik/sunucu";
import { removeFiles } from "@/lib/storage";
export const GET = api(async (_r, { user, params }) => withUser(user.id, (tx) => loadForm(tx, uuid(params.id))));
/** Cevap anahtarı değişince bütün kâğıtlar yeniden puanlanır. */
export const PATCH = api(async (req, { user, params }) => {
  const id = uuid(params.id), b = await body(req, z.object({ title: z.string().trim().min(1, "Form adı yazın.").max(200).optional(), penalty: z.union([z.literal(0), z.literal(3), z.literal(4)]).optional(), key: z.array(z.object({ answer: z.string().max(1), points: z.number().min(0).max(1000) })).max(100).optional() }));
  return withUser(user.id, async (tx) => {
    await tx`select 1 from optical_forms where id = ${id} for update`; const f = await formHead(tx, id), l = f.layout; if (b.penalty !== undefined) l.penalty = b.penalty;
    if (b.key) { if (b.key.length !== l.items.length) throw new AppError("Cevap anahtarı soru sayısıyla uyuşmuyor."); b.key.forEach((k, i) => { const q = l.items[i], ok = q.k === "harf" ? "ABCDE".slice(0, q.n) + "*" : q.k === "dy" ? "DY*" : ""; if (k.answer && !ok.includes(k.answer)) throw new AppError(`${i + 1}. sorunun cevabı geçersiz.`); q.answer = k.answer; q.points = k.points; }); }
    await tx`update optical_forms set title = ${b.title ?? f.title}, layout = ${json(l)}, updated_at = now() where id = ${id}`; await saveResults(tx, user.id, f); return loadForm(tx, id);
  });
});
export const DELETE = api(async (_r, { user, params, token }) => { const id = uuid(params.id), p = await withUser(user.id, async (tx) => { const r = await tx`select path from optical_scans where form_id = ${id} and path is not null`; const d = await tx`delete from optical_forms where id = ${id}`; if (!d.count) throw new AppError("Optik form bulunamadı.", 404); return r.map((x) => x.path as string); }); await removeFiles(token, p); });
