import { z } from "zod";
import { AppError, api, body, uuid } from "@/lib/api";
import { json, withUser } from "@/lib/db";
import { gorselYollari, notSema, type NotDoc } from "@/lib/not/model";
import { yollariDenetle } from "@/lib/not/sunucu";
import { removeFiles } from "@/lib/storage";
/** Kayıt, düzenlenen sürüm hâlâ güncelse yapılır; iki sekme birbirinin işini ezmez. */
export const PATCH = api(async (req, { user, params }) => {
  const b = await body(req, notSema.extend({ version: z.number().int() })), id = uuid(params.id); yollariDenetle(b.doc, user.id);
  const [r] = await withUser(user.id, async (tx) => { const l = await tx`update lesson_notes set title = ${b.title}, subject = ${b.subject}, grade = ${b.grade}, topic = ${b.topic}, doc = ${json(b.doc)}, version = version + 1 where id = ${id} and version = ${b.version} returning version`; if (!l.length) throw (await tx`select 1 from lesson_notes where id = ${id}`).length ? new AppError("Bu ders notu başka bir sekmede ya da cihazda değiştirildi. Son hâlini görmek için sayfayı yenileyin.", 409) : new AppError("Ders notu bulunamadı.", 404); return l; });
  return { version: r.version };
});
export const DELETE = api(async (_r, { user, params, token }) => {
  const id = uuid(params.id), bos = await withUser(user.id, async (tx) => { const [r] = await tx`delete from lesson_notes where id = ${id} returning doc`; if (!r) return []; const l = gorselYollari(r.doc as NotDoc); if (!l.length) return []; // kopyalanan notların ortak görselleri kalır
    const k = new Set((await tx`select distinct b->>'path' as p from lesson_notes, jsonb_array_elements(doc->'bloklar') b where b->>'t' = 'gorsel' and b->>'path' in ${tx(l)}`).map((x) => x.p)); return l.filter((p) => !k.has(p)); });
  if (bos.length) await removeFiles(token, bos);
});
