import { z } from "zod";
import { AppError, api, body, uuid } from "@/lib/api";
import { dropImages, recrop, saveCrop } from "@/lib/belge";
import { json, withUser } from "@/lib/db";
import { insertQuestion } from "@/lib/sorular";
import { questionInput, type QType } from "@/lib/soru";
import type { Region } from "@/lib/pdf/types";
export const maxDuration = 120;
const ids = z.array(z.uuid()).min(1).max(200), n = z.number().finite();
const input = z.discriminatedUnion("islem", [
  z.object({ islem: z.literal("birlestir"), ids: ids.min(2, "Birleştirmek için en az iki soru seçin.").max(6) }),
  z.object({ islem: z.literal("bol"), id: z.uuid(), page: z.number().int(), y: n }),
  z.object({ islem: z.literal("sil"), ids }),
  z.object({ islem: z.literal("yeni"), region: z.object({ page: z.number().int().min(1), x: n, y: n, w: n, h: n }) }),
  z.object({ islem: z.literal("onayla"), ids, grade: z.number().int().min(1).max(12).nullable(), subject: z.string().trim().max(120).nullable(), topic: z.string().trim().max(200).nullable() }),
]);
export const POST = api(async (req, { user, params, token }) => {
  const id = uuid(params.id), b = await body(req, input), uid = user.id;
  const load = (list: string[]) => withUser(uid, async (tx) => {
    const [doc] = await tx`select * from uploaded_documents where id = ${id}`; if (!doc) throw new AppError("Belge bulunamadı.", 404);
    const qs = list.length ? await tx`select * from extracted_questions where document_id = ${id} and id in ${tx(list)} order by position` : []; if (qs.length !== new Set(list).size) throw new AppError("Bazı sorular bulunamadı. Sayfayı yenileyin.", 404);
    const rs = list.length ? await tx`select * from question_crop_regions where extracted_id in ${tx(list)} and not shared order by position` : [];
    return { doc: doc as unknown as { path: string; name: string }, qs, reg: (q: string): Region[] => rs.filter((r) => r.extracted_id === q).map((r) => ({ page: r.page_no, x: r.x, y: r.y, w: r.w, h: r.h })) };
  });
  if (b.islem === "birlestir") {
    const { doc, qs, reg } = await load(b.ids), [first, ...rest] = qs; if (rest.some((q) => q.question_id)) throw new AppError("Onaylanmış sorular başka soruyla birleştirilemez.");
    const r = await recrop(token, uid, doc, qs.flatMap((q) => reg(q.id)), first.number, false), old = await saveCrop(uid, first.id, r, { keepText: true });
    await withUser(uid, async (tx) => { const opts = qs.flatMap((q) => q.options).filter((o, i, a) => a.findIndex((k) => k.label === o.label) === i); await tx`update extracted_questions set body = ${qs.map((q) => q.body).filter(Boolean).join("\n")}, options = ${json(opts)}, answer = ${qs.find((q) => q.answer)?.answer ?? null} where id = ${first.id}`; await tx`delete from extracted_questions where id in ${tx(rest.map((q) => q.id))}`; });
    await dropImages(token, uid, [old, ...rest.map((q) => q.image_path)]); return { id: first.id };
  }
  if (b.islem === "bol") {
    const { doc, qs: [q], reg } = await load([b.id]), rs = reg(b.id), k = rs.findIndex((r) => r.page === b.page && b.y > r.y + 6 && b.y < r.y + r.h - 6); if (k < 0) throw new AppError("Bölme çizgisi sorunun içinde olmalı.");
    const g = rs[k], r1 = await recrop(token, uid, doc, [...rs.slice(0, k), { ...g, h: b.y - g.y }], q.number, true), r2 = await recrop(token, uid, doc, [{ ...g, y: b.y, h: g.y + g.h - b.y }, ...rs.slice(k + 1)], q.number + 1, true);
    const old = await saveCrop(uid, b.id, r1);
    const nid = await withUser(uid, async (tx) => { const [nx] = await tx`select min(position) as p from extracted_questions where document_id = ${id} and position > ${q.position}`; const [r] = await tx`insert into extracted_questions (document_id, owner_id, position, number, test_no) values (${id}, ${uid}, ${nx.p == null ? q.position + 1 : (q.position + nx.p) / 2}, ${q.number + 1}, ${q.test_no}) returning id`; return r.id as string; });
    await saveCrop(uid, nid, r2); await dropImages(token, uid, [old]); return { id: nid };
  }
  if (b.islem === "sil") { const { qs } = await load(b.ids); await withUser(uid, (tx) => tx`delete from extracted_questions where id in ${tx(b.ids)}`); await dropImages(token, uid, qs.flatMap((q) => [q.image_path, q.shared_path])); return; }
  if (b.islem === "yeni") {
    const { doc } = await load([]), prev = await withUser(uid, (tx) => tx`select e.position, e.number from extracted_questions e join lateral (select * from question_crop_regions c where c.extracted_id = e.id and not c.shared order by position limit 1) r on true where e.document_id = ${id} and (r.page_no < ${b.region.page} or (r.page_no = ${b.region.page} and ((r.x + r.w / 2 < ${b.region.x}) or (r.y < ${b.region.y} and r.x < ${b.region.x + b.region.w})))) order by e.position desc limit 1`), num = (prev[0]?.number ?? 0) + 1;
    const r = await recrop(token, uid, doc, [b.region], num, true);
    const nid = await withUser(uid, async (tx) => { const p = prev[0]?.position ?? -1, [nx] = await tx`select min(position) as p from extracted_questions where document_id = ${id} and position > ${p}`; const [k] = await tx`insert into extracted_questions (document_id, owner_id, position, number) values (${id}, ${uid}, ${nx.p == null ? p + 1 : (p + nx.p) / 2}, ${num}) returning id`; return k.id as string; });
    await saveCrop(uid, nid, r); return { id: nid };
  }
  const { doc, qs } = await load(b.ids);
  const out = await withUser(uid, async (tx) => {
    const made: string[] = [];
    for (const q of qs) {
      if (q.question_id) { made.push(q.question_id); continue; } if (!q.image_path) continue;
      const opts = (q.options as { label: string; text: string }[]).map((o) => ({ label: o.label, body: o.text })), type: QType = opts.length >= 2 ? "coktan_secmeli" : (q.analysis?.tur ?? (/^[A-E]$/.test(q.answer ?? "") ? "coktan_secmeli" : "acik_uclu"));
      const v = questionInput.parse({ type, body: q.body, options: type === "coktan_secmeli" ? opts : [], answer: q.answer ?? "", grade: b.grade, subject: b.subject, topic: b.topic, use_image: true, extra: q.analysis?.numara ? { numara: q.analysis.numara } : {},
        images: [...(q.shared_path ? [{ path: q.shared_path, width: q.shared_w, height: q.shared_h, kind: "ortak" }] : []), { path: q.image_path, width: q.image_w, height: q.image_h, kind: "orijinal" }] });
      const nid = await insertQuestion(tx, uid, v, { source: "pdf", label: `${doc.name} – ${q.number}. soru`, bank: true }); await tx`update extracted_questions set status = 'onaylandi', question_id = ${nid} where id = ${q.id}`; await tx`update question_bank set added_at = now() - ${made.length} * interval '1 millisecond' where question_id = ${nid}`; made.push(nid);
    }
    await tx`update uploaded_documents d set status = 'tamamlandi' where id = ${id} and status = 'mudahale' and not exists (select 1 from extracted_questions e where e.document_id = d.id and e.status = 'bekliyor' and e.crop_confidence < 0.7)`; return made;
  });
  return { ids: out };
});
