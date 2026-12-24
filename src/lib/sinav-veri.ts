import "server-only";
import { AppError } from "./errors";
import type { CurrentUser } from "./auth";
import { sql, withUser, type Tx } from "./db";
import type { BookletItem } from "./booklet";
import { loadQuestions } from "./sorular";
import { acilisBasligi, examSettings, type ExamSettings } from "./sinav";
import type { Question } from "./soru";
export interface ExamItem { q: Question; points: number; fixed: boolean; group_key: string | null }
export interface Exam { id: string; title: string; grade: number | null; subject: string | null; duration_min: number | null; settings: ExamSettings; items: ExamItem[]; booklets: { code: string; rows: { question_id: string | null; option_order: string; answer: string }[] }[]; updated_at: string }
export async function loadExam(tx: Tx, id: string): Promise<Exam> {
  const [e] = await tx`select * from examinations where id = ${id}`; if (!e) throw new AppError("Sınav bulunamadı.", 404);
  const r = await tx`select question_id, points::float8, fixed, group_key from examination_questions where exam_id = ${id} order by position`, qs = await loadQuestions(tx, r.map((x) => x.question_id));
  const b = await tx`select b.code, jsonb_agg(jsonb_build_object('question_id', q.question_id, 'option_order', q.option_order, 'answer', q.answer) order by q.position) as rows from examination_booklets b join booklet_questions q on q.booklet_id = b.id where b.exam_id = ${id} group by b.code order by b.code`;
  return { ...(e as unknown as Exam), settings: examSettings.parse(e.settings ?? {}), items: qs.map((q) => { const x = r.find((k) => k.question_id === q.id)!; return { q, points: x.points, fixed: x.fixed, group_key: x.group_key }; }), booklets: b as unknown as Exam["booklets"] };
}
export const toBooklet = (i: ExamItem): BookletItem => ({ id: i.q.id, type: i.q.type, answer: i.q.answer, options: i.q.options, use_image: i.q.use_image, fixed: i.fixed, group_key: i.group_key });
interface NewExam { title: string; grade: number | null; subject: string | null; duration: number | null; ids: string[]; points?: number | null; groups?: Map<string, string>; settings?: Partial<ExamSettings> }
export const createExam = (u: CurrentUser, v: NewExam) => withUser(u.id, (tx) => createExamTx(tx, u, v));
export async function createExamTx(tx: Tx, u: CurrentUser, v: NewExam) {
    if (u.limits.maks_sinav) { await tx`select pg_advisory_xact_lock(hashtext(${u.id}))`; const [n] = await tx`select count(*)::int as n from examinations`; if (n.n >= u.limits.maks_sinav) throw new AppError(`${u.planName} planında en fazla ${u.limits.maks_sinav} sınav saklanabilir. Eski bir sınavı silebilir ya da planınızı yükseltebilirsiniz.`, 402); }
    const [t] = await tx`select t.exam_defaults, t.institution_name, t.logo_path from teacher_settings t`;
    const s = examSettings.parse({ bosluk: 15, ...(t?.exam_defaults ?? {}), ...acilisBasligi(t?.exam_defaults, t?.institution_name ?? "", u.name), ...v.settings });
    const [e] = await tx`insert into examinations (owner_id, title, grade, subject, duration_min, settings) values (${u.id}, ${v.title}, ${v.grade}, ${v.subject}, ${v.duration}, ${sql.json(s as never)}) returning id`;
    if (v.ids.length) { const ok = new Set((await tx`select id from questions where id in ${tx(v.ids)}`).map((r) => r.id)), l = [...new Set(v.ids)].filter((i) => ok.has(i)), p = v.points ?? Math.floor(10000 / l.length) / 100; await tx`insert into question_bank (question_id, owner_id) select id, owner_id from questions where id in ${tx(l)} on conflict do nothing`; await tx`insert into examination_questions ${tx(l.map((q, i) => ({ exam_id: e.id, question_id: q, owner_id: u.id, position: i, points: p, group_key: v.groups?.get(q) ?? null })))}`; }
    return e.id as string;
}
