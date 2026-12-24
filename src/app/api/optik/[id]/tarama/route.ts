import { randomUUID } from "node:crypto";
import { z } from "zod";
import { AppError, api, body, limit, uuid } from "@/lib/api";
import { json, withUser } from "@/lib/db";
import { sniff } from "@/lib/dosya";
import { optikSiniri } from "@/lib/kullanim";
import { blocking, issues, sheets } from "@/lib/optik/not";
import { answersSchema, checkScan, formHead, loadForm, needPlan, saveResults } from "@/lib/optik/sunucu";
import { putFile, removeFiles } from "@/lib/storage";
const schema = z.object({ kod: z.number().int(), number: z.string().regex(/^[0-9?]{0,10}$/), booklet: z.string().regex(/^[A-D?]?$/), answers: answersSchema, conf: z.array(z.number().min(0).max(1)).max(100), confidence: z.number().min(0).max(1), image: z.string().max(2_000_000).regex(/^[A-Za-z0-9+/=]+$/) });
/** Okuma tarayıcıda yapılır; burada formla tutarlılığı denetlenip düzleştirilmiş görüntüsüyle saklanır. */
export const POST = api(async (req, { user, params, token }) => {
  const id = uuid(params.id); needPlan(user); await limit(`optik:${user.id}`, 120, 60, "Çok hızlı tarıyorsunuz. Birkaç saniye bekleyin."); const b = await body(req, schema), img = Buffer.from(b.image, "base64"); if (sniff(img) !== "image/jpeg") throw new AppError("Kâğıt görüntüsü okunamadı.");
  const sid = randomUUID(), path = `${user.id}/optik/${sid}.jpg`;
  const f = await withUser(user.id, (tx) => formHead(tx, id)), sh = sheets(f.layout, f.kod).find((s) => s.spec.kod === b.kod); if (!sh) throw new AppError("Bu kâğıt başka bir optik forma ait."); const reading = { booklet: sh.booklet || b.booklet, answers: b.answers, conf: b.conf, number: b.number }; checkScan(f.layout, reading);
  await putFile(token, path, img, "image/jpeg"); let dup: string | null = null;
  try {
    const r = await withUser(user.id, async (tx) => {
      await tx`select 1 from optical_forms where id = ${id} for update`; const [n] = await tx`select count(*)::int as n from optical_scans where form_id = ${id}`; if (n.n >= 2000) throw new AppError("Bir formda en fazla 2000 kâğıt saklanabilir.");
      // Aynı kâğıt ikinci kez okutulursa yeni kayıt açılmaz.
      if (b.number) dup = (await tx`select id from optical_scans where form_id = ${id} and student_no = ${b.number} and (reading->>'raw' = ${b.answers.join("|")})`)[0]?.id ?? null; if (dup) return; await optikSiniri(tx, user);
      const [p] = b.number && !b.number.includes("?") ? await tx`select student_name, class_name from optical_scans where student_no = ${b.number} and student_name is not null order by created_at desc limit 1` : [], ok = !issues(f.layout, reading).length;
      await tx`insert into optical_scans (id, form_id, owner_id, path, reading, confidence, status, student_no, student_name, class_name) values (${sid}, ${id}, ${user.id}, ${path}, ${json({ booklet: reading.booklet, answers: b.answers, conf: b.conf, raw: b.answers.join("|") })}, ${b.confidence}, ${ok ? "tamam" : "bekliyor"}, ${b.number || null}, ${p?.student_name ?? null}, ${p?.class_name ?? null})`; await saveResults(tx, user.id, f, sid);
    });
    void r; if (dup) await removeFiles(token, [path]); return { id: dup ?? sid, dup: !!dup, blocking: blocking(f.layout, reading), form: await withUser(user.id, (tx) => loadForm(tx, id)) };
  } catch (e) { await removeFiles(token, [path]); throw e; }
});
