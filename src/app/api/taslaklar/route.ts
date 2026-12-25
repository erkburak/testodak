import { z } from "zod";
import { AppError, api, body, limit } from "@/lib/api";
import { dropImages } from "@/lib/belge";
import { json, withUser } from "@/lib/db";
import { taslakDoc, taslakYollari } from "@/lib/taslak";
/** Taslağı kaydeder; id verilirse aynı taslağın üstüne yazar. Taslak bu arada silindiyse yenisi açılır. */
export const POST = api(async (req, { user, token }) => {
  const b = await body(req, z.object({ id: z.uuid().nullable(), title: z.string().trim().min(1).max(200), doc: taslakDoc })), paths = taslakYollari(b.doc);
  if (paths.some((p) => !p.startsWith(user.id + "/") || p.includes(".."))) throw new AppError("Görsel yolu geçersiz.", 403); await limit(`taslak:${user.id}`, 120, 3600, "Çok sık taslak kaydediyorsunuz. Birkaç dakika sonra yeniden deneyin.");
  const { r, eski } = await withUser(user.id, async (tx) => {
    const v = { title: b.title, question_count: b.doc.sorular.length, doc: json(b.doc), paths };
    if (b.id) { const [e] = await tx`select paths from exam_drafts where id = ${b.id} for update`; if (e) { const [r] = await tx`update exam_drafts set title = ${v.title}, question_count = ${v.question_count}, doc = ${v.doc}, paths = ${paths} where id = ${b.id} returning id, updated_at`; return { r, eski: e.paths as string[] }; } }
    if ((await tx`select count(*)::int as n from exam_drafts`)[0].n >= 100) throw new AppError("En fazla 100 taslak saklanabilir. Sınavlarım sayfasından eski taslakları silin.");
    const [r] = await tx`insert into exam_drafts (owner_id, title, question_count, doc, paths) values (${user.id}, ${v.title}, ${v.question_count}, ${v.doc}, ${paths}) returning id, updated_at`; return { r, eski: [] as string[] };
  });
  const yeni = new Set(paths), bos = eski.filter((p) => !yeni.has(p)); if (bos.length) await dropImages(token, user.id, bos);
  return { id: r.id as string, surum: new Date(r.updated_at).toISOString() };
});
