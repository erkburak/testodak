import "server-only";
import { randomInt } from "node:crypto";
import { z } from "zod";
import type { CurrentUser } from "../auth";
import { json, withUser, type Tx } from "../db";
import { AppError } from "../errors";
import { loadExam } from "../sinav-veri";
import { MAX_Q } from "./form";
import { gradeScan, issues, needsSplit, type OptItem, type OptLayout, type OptResult } from "./not";
const penalty = z.union([z.literal(0), z.literal(3), z.literal(4)]), digits = z.number().int().min(3).max(10);
export const formSchema = z.discriminatedUnion("tur", [
  z.object({ tur: z.literal("sinav"), exam_id: z.uuid(), digits, penalty }),
  z.object({ tur: z.literal("bos"), title: z.string().trim().min(1, "Form adı yazın.").max(200), count: z.number().int().min(1, "Soru sayısı yazın.").max(MAX_Q, `Bir formda en fazla ${MAX_Q} soru olabilir.`), options: z.number().int().min(2).max(5), total: z.number().min(1).max(1000), digits, penalty }),
]);
export function needPlan(u: CurrentUser) { if (!u.limits.optik) throw new AppError("Optik okuyucu Öğretmen Pro planında kullanılabilir.", 402); }
export async function createForm(u: CurrentUser, b: z.infer<typeof formSchema>) {
  needPlan(u); return withUser(u.id, async (tx) => {
    let items: OptItem[], order: OptLayout["order"], head: { title: string; grade: number | null; subject: string | null; exam_id: string | null };
    if (b.tur === "bos") { items = Array.from({ length: b.count }, () => ({ k: "harf", n: b.options, answer: "", points: Math.round((b.total / b.count) * 10000) / 10000 })); order = { "": items.map((_, i) => ({ i, o: "" })) }; head = { title: b.title, grade: null, subject: null, exam_id: null }; }
    else {
      const e = await loadExam(tx, b.exam_id); if (!e.items.length) throw new AppError("Önce sınava soru ekleyin."); if (e.items.length > MAX_Q) throw new AppError(`Bir formda en fazla ${MAX_Q} soru olabilir.`);
      items = e.items.map(({ q, points }) => { const x = { q: q.id, points, topic: q.topic, objective: q.objective }; return q.type === "coktan_secmeli" ? { k: "harf", n: Math.max(2, q.options.length || ((e.grade ?? q.grade ?? 0) >= 9 ? 5 : 4)), answer: q.answer, ...x } : q.type === "dogru_yanlis" ? { k: "dy", n: 2, answer: q.answer === "Doğru" ? "D" : q.answer === "Yanlış" ? "Y" : "", ...x } : { k: "yok", n: 0, answer: "", ...x }; });
      if (items.every((x) => x.k === "yok")) throw new AppError("Bu sınavda optikle okunabilecek soru yok. Optik form test ve doğru/yanlış soruları için kullanılır.");
      const at = new Map(e.items.map((x, i) => [x.q.id, i])), stale = e.booklets.some((k) => k.rows.length !== items.length || k.rows.some((r) => !r.question_id || !at.has(r.question_id))); if (stale) throw new AppError("Sınavın soruları kitapçıklardan sonra değişmiş. Önce sınavda kitapçıkları yeniden oluşturun.");
      order = e.booklets.length ? Object.fromEntries(e.booklets.map((k) => [k.code, k.rows.map((r) => ({ i: at.get(r.question_id!)!, o: r.option_order }))])) : { "": items.map((_, i) => ({ i, o: "" })) }; head = { title: e.title, grade: e.grade, subject: e.subject, exam_id: e.id };
    }
    const layout: OptLayout = { digits: b.digits, penalty: b.penalty, items, order, split: needsSplit({ items, order }) };
    for (let t = 0; t < 6; t++) { const r = await tx`insert into optical_forms ${tx({ ...head, owner_id: u.id, layout: json(layout), kod: randomInt(1, 2 ** 22) } as never)} on conflict do nothing returning id`; if (r.count) return { id: r[0].id as string }; }
    throw new AppError("Form oluşturulamadı. Tekrar deneyin.", 503);
  });
}
export interface Scan { id: string; path: string | null; number: string; name: string | null; cls: string | null; booklet: string; answers: string[]; conf: number[]; confidence: number; status: "bekliyor" | "tamam"; manual: Record<string, number>; created_at: string; issues: string[]; same: boolean; result: OptResult }
export interface Form { id: string; exam_id: string | null; title: string; subject: string | null; kod: number; layout: OptLayout; scans: Scan[]; stats: { i: number; right: number; blank: number; of: number; dist: Record<string, number> }[] }
export async function formHead(tx: Tx, id: string) { const [f] = await tx`select id, exam_id, title, grade, subject, kod, layout from optical_forms where id = ${id}`; if (!f) throw new AppError("Optik form bulunamadı.", 404); return f as unknown as Omit<Form, "scans" | "stats">; }
export async function loadForm(tx: Tx, id: string): Promise<Form> {
  const f = await formHead(tx, id), r = await tx`select id, path, student_no, student_name, class_name, reading, confidence::float8, status, manual, created_at from optical_scans where form_id = ${id} order by student_no nulls first, created_at`, seen = new Map<string, number>(); for (const x of r) if (x.student_no) seen.set(x.student_no, (seen.get(x.student_no) ?? 0) + 1);
  const scans = r.map((x): Scan => { const s = { booklet: x.reading.booklet as string, answers: x.reading.answers as string[], number: (x.student_no ?? "") as string }; return { id: x.id, path: x.path, ...s, name: x.student_name, cls: x.class_name, conf: x.reading.conf, confidence: x.confidence, status: x.status, manual: x.manual, created_at: x.created_at, issues: issues(f.layout, s), same: !!x.student_no && seen.get(x.student_no)! > 1, result: gradeScan(f.layout, s, x.manual) }; });
  const ok = scans.filter((s) => s.status === "tamam"), stats = f.layout.items.map((_, i) => { const p = ok.map((s) => s.result.per[i]).filter((x) => x && x.got !== "bekliyor"), dist: Record<string, number> = {}; for (const x of p) if (x.a) dist[x.a] = (dist[x.a] ?? 0) + 1; return { i, right: p.filter((x) => x.got === "dogru" || x.got === "iptal").length, blank: p.filter((x) => x.got === "bos").length, of: p.length, dist }; });
  return { ...f, scans, stats };
}
/** Sonuç tablosuna yalnızca onaylanmış kâğıtlar girer. */
export async function saveResults(tx: Tx, owner: string, f: Pick<Form, "id" | "exam_id" | "layout">, scanId?: string) {
  const r = await tx`select id, student_no, reading, manual, status from optical_scans where form_id = ${f.id} ${scanId ? tx`and id = ${scanId}` : tx``}`, ids = r.map((x) => x.id); if (!ids.length) return; await tx`delete from examination_results where scan_id in ${tx(ids)}`;
  const rows = r.filter((x) => x.status === "tamam").map((x) => { const g = gradeScan(f.layout, x.reading, x.manual); return { exam_id: f.exam_id, scan_id: x.id, owner_id: owner, correct: g.correct, wrong: g.wrong, blank: g.blank, partial: g.partial, pending: g.pending, score: g.score, max_score: g.max }; }); if (rows.length) await tx`insert into examination_results ${tx(rows as never)}`;
}
export const answersSchema = z.array(z.string().regex(/^([A-EDY?*])?$/)).max(MAX_Q);
export function checkScan(l: OptLayout, s: { booklet: string; answers: string[] }) { if (s.answers.length !== l.items.length) throw new AppError("Okunan cevap sayısı formla uyuşmuyor."); if (s.booklet && s.booklet !== "?" && !(s.booklet in l.order)) throw new AppError("Kitapçık bu formda yok."); }
