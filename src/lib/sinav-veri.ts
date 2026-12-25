import "server-only";
import { AppError } from "./errors";
import type { CurrentUser } from "./auth";
import { sql, withUser, type Tx } from "./db";
import type { BookletItem } from "./booklet";
import { sinavSiniri, soruSiniri } from "./kullanim";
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
    soruSiniri(u, new Set(v.ids).size); await sinavSiniri(tx, u);
    const [t] = await tx`select t.exam_defaults, t.institution_name, t.logo_path from teacher_settings t`;
    const s = examSettings.parse({ bosluk: 15, ...(t?.exam_defaults ?? {}), ...acilisBasligi(t?.exam_defaults, t?.institution_name ?? "", u.name), ...v.settings });
    const [e] = await tx`insert into examinations (owner_id, title, grade, subject, duration_min, settings) values (${u.id}, ${v.title}, ${v.grade}, ${v.subject}, ${v.duration}, ${sql.json(s as never)}) returning id`;
    await sorulariYaz(tx, u.id, e.id, v);
    return e.id as string;
}
async function sorulariYaz(tx: Tx, uid: string, examId: string, v: Pick<NewExam, "ids" | "points" | "groups">) {
    if (v.ids.length) { const ok = new Set((await tx`select id from questions where id in ${tx(v.ids)}`).map((r) => r.id)), l = [...new Set(v.ids)].filter((i) => ok.has(i)), p = v.points ?? Math.floor(10000 / l.length) / 100; await tx`insert into question_bank (question_id, owner_id) select id, owner_id from questions where id in ${tx(l)} on conflict do nothing`; await tx`insert into examination_questions ${tx(l.map((q, i) => ({ exam_id: examId, question_id: q, owner_id: uid, position: i, points: p, group_key: v.groups?.get(q) ?? null })))}`; }
}
/** Aynı kâğıt yeniden hazırlanınca sınavın üstüne yazılabilir mi? Online açılmış ya da optik formu olan sınavın soruları değişmemeli. */
export async function yenilenebilir(tx: Tx, id: string) { const [r] = await tx`select not exists (select 1 from online_examinations o where o.exam_id = e.id) and not exists (select 1 from optical_forms f where f.exam_id = e.id) as ok from examinations e where e.id = ${id} for update`; return !!r?.ok; }
/** Var olan sınavın sorularını ve ayarlarını yeniler; aylık sınav hakkından düşmez. Eski kitapçıklar geçersiz kaldığı için silinir. */
export async function yenileExamTx(tx: Tx, u: CurrentUser, id: string, v: NewExam) {
  const [e] = await tx`select settings, (select count(*)::int from examination_questions where exam_id = ${id}) as n from examinations where id = ${id}`; soruSiniri(u, new Set(v.ids).size, e.n);
  const s = examSettings.parse({ ...e.settings, ...v.settings }); await tx`delete from examination_booklets where exam_id = ${id}`; await tx`delete from examination_questions where exam_id = ${id}`;
  await tx`update examinations set title = ${v.title}, grade = ${v.grade}, subject = ${v.subject}, duration_min = ${v.duration}, settings = ${sql.json(s as never)} where id = ${id}`; await sorulariYaz(tx, u.id, id, v); return id;
}
