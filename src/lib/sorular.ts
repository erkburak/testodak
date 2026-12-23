import "server-only";
import { AppError } from "./errors";
import { json, type Tx } from "./db";
import type { GenQuestion } from "./ai/uretim";
import { questionInput, type Question, type QuestionInput } from "./soru";
/** RLS altında çalışır: yalnızca oturum sahibinin soruları döner. */
export async function loadQuestions(tx: Tx, ids: string[]): Promise<Question[]> {
  if (!ids.length) return [];
  const r = await tx<Question[]>`select q.*, exists (select 1 from question_bank b where b.question_id = q.id) as in_bank,
    coalesce((select jsonb_agg(jsonb_build_object('label', o.label, 'body', o.body) order by o.label) from question_options o where o.question_id = q.id), '[]') as options,
    coalesce((select jsonb_agg(jsonb_build_object('path', i.path, 'width', i.width, 'height', i.height, 'kind', i.kind) order by i.position) from question_images i where i.question_id = q.id), '[]') as images
    from questions q where q.id in ${tx(ids)}`;
  const m = new Map(r.map((q) => [q.id, q])); return ids.map((i) => m.get(i)).filter((q): q is Question => !!q);
}
async function children(tx: Tx, owner: string, id: string, q: QuestionInput) {
  if (q.options.length) await tx`insert into question_options ${tx(q.options.map((o) => ({ question_id: id, label: o.label, body: o.body })))}`;
  if (q.images.length) await tx`insert into question_images ${tx(q.images.map((i, n) => ({ question_id: id, owner_id: owner, kind: i.kind, path: i.path, width: i.width, height: i.height, position: n })))}`;
}
const row = (q: QuestionInput) => ({ type: q.type, body: q.body, extra: json(q.extra), answer: q.answer, explanation: q.explanation, grade: q.grade, subject: q.subject, topic: q.topic, subtopic: q.subtopic, objective: q.objective, objective_id: q.objective_id, difficulty: q.difficulty, use_image: q.use_image });
function checkPaths(owner: string, q: QuestionInput) { if (q.images.some((i) => !i.path.startsWith(owner + "/") || i.path.includes(".."))) throw new AppError("Görsel yolu geçersiz.", 403); }
export async function insertQuestion(tx: Tx, owner: string, q: QuestionInput, o: { source: "elle" | "pdf" | "ai"; label?: string | null; verified?: string; bank: boolean }): Promise<string> {
  checkPaths(owner, q);
  const [r] = await tx`insert into questions ${tx({ ...row(q), owner_id: owner, source: o.source, source_label: o.label ?? null, verified: o.verified ?? "yok" } as never)} returning id`;
  await children(tx, owner, r.id, q); if (o.bank) await tx`insert into question_bank (question_id, owner_id) values (${r.id}, ${owner})`;
  return r.id;
}
export async function updateQuestion(tx: Tx, owner: string, id: string, q: QuestionInput, verified?: string) {
  checkPaths(owner, q);
  const r = await tx`update questions set ${tx({ ...row(q), ...(verified ? { verified } : {}) } as never)} where id = ${id}`; if (!r.count) throw new AppError("Soru bulunamadı.", 404);
  await tx`delete from question_options where question_id = ${id}`; await tx`delete from question_images where question_id = ${id}`; await children(tx, owner, id, q);
}
export const fromGen = (q: GenQuestion): QuestionInput => questionInput.parse({ ...q, images: [], use_image: false });
