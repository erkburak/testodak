import { z } from "zod";
import { AppError, api, body, uuid } from "@/lib/api";
import { json, withUser } from "@/lib/db";
import { blocking } from "@/lib/optik/not";
import { answersSchema, checkScan, formHead, loadForm, saveResults } from "@/lib/optik/sunucu";
import { removeFiles } from "@/lib/storage";
const opt = (n: number) => z.string().trim().max(n).nullable().transform((v) => v || null);
export const PATCH = api(async (req, { user, params }) => {
  const id = uuid(params.id), tid = uuid(params.tid), b = await body(req, z.object({ number: z.string().trim().regex(/^[0-9?]{0,10}$/, "Numara yalnızca rakamlardan oluşmalı."), name: opt(120), cls: opt(40), booklet: z.string().max(1), answers: answersSchema, manual: z.record(z.string().regex(/^\d{1,2}$/), z.number().min(0).max(1000)), onay: z.boolean() }));
  return withUser(user.id, async (tx) => {
    const f = await formHead(tx, id), [s] = await tx`select reading from optical_scans where id = ${tid} and form_id = ${id} for update`; if (!s) throw new AppError("Kâğıt bulunamadı.", 404); checkScan(f.layout, b);
    for (const [k, v] of Object.entries(b.manual)) { const q = f.layout.items[+k]; if (!q || q.k !== "yok" || v > q.points) throw new AppError(`${+k + 1}. sorunun puanı en fazla ${q?.points ?? 0} olabilir.`); }
    if (b.onay) { const e = blocking(f.layout, b); if (e.length) throw new AppError(`Onaylamadan önce düzeltin: ${e.join(", ")}.`); }
    await tx`update optical_scans set student_no = ${b.number || null}, student_name = ${b.name}, class_name = ${b.cls}, manual = ${json(b.manual)}, status = ${b.onay ? "tamam" : "bekliyor"}, reading = ${json({ ...s.reading, booklet: b.booklet, answers: b.answers })} where id = ${tid}`; await saveResults(tx, user.id, f, tid); return loadForm(tx, id);
  });
});
export const DELETE = api(async (_r, { user, params, token }) => { const id = uuid(params.id), tid = uuid(params.tid), r = await withUser(user.id, (tx) => tx`delete from optical_scans where id = ${tid} and form_id = ${id} returning path`); if (!r.count) throw new AppError("Kâğıt bulunamadı.", 404); if (r[0].path) await removeFiles(token, [r[0].path]); return withUser(user.id, (tx) => loadForm(tx, id)); });
