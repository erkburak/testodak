import "server-only";
import { cookies } from "next/headers";
import { sha, token } from "./crypto";
import { sql, type Tx } from "./db";
import { answersOf, finish, type Online, type Participant } from "./online";
import { deadline, GRACE, phase, studentView, type OnlineQ, type Result, type StudentQ } from "./online-tip";
const name = (code: string) => `sinav_${code}`;
export async function setSeat(code: string): Promise<string> { const t = token(); (await cookies()).set(name(code), t, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 7 * 86400 }); return sha(t); }
export const clearSeat = async (code: string) => { (await cookies()).delete(name(code)); };
export async function seat(o: Online, tx: Tx | typeof sql = sql, lock = false): Promise<Participant | null> {
  const t = (await cookies()).get(name(o.code))?.value; if (!t) return null;
  const [p] = await (tx as typeof sql)<Participant[]>`select * from examination_participants where online_exam_id = ${o.id} and token_hash = ${sha(t)} ${lock ? sql`for update` : sql``}`; return p ?? null;
}
export interface ReviewItem { q: Omit<OnlineQ, "fixed" | "group_key">; answer: string | null; score: number | null }
export interface StudentState {
  now: number; phase: "bekliyor" | "acik" | "kapali"; code: string; title: string; subject: string | null; grade: number | null; school: string; teacher: string; count: number; points: number; duration: number | null; starts_at: string | null; ends_at: string | null; needPassword: boolean; askNo: boolean; askClass: boolean;
  me: null | { id: string; name: string; finished: boolean; by: string | null; deadline: number | null; seq: number; late: boolean; questions?: StudentQ[]; answers?: Record<string, string>; result?: Result; review?: ReviewItem[]; reviewLater?: boolean };
}
export async function studentState(o: Online): Promise<StudentState> {
  let p = await seat(o); const d = p && deadline(o, p.started_at);
  if (p && !p.finished_at && (o.status === "kapali" || (d && d + GRACE * 1000 < Date.now()))) { const id = p.id; await sql.begin((tx) => finish(tx, o, id, o.status === "kapali" ? "ogretmen" : "sure", d ? new Date(Math.min(d, Date.now())) : new Date())); p = await seat(o); }
  const [e] = await sql`select settings->>'kurum' as school, settings->>'ogretmen' as teacher from examinations where id = ${o.exam_id}`, ph = phase(o);
  const s: StudentState = { now: Date.now(), phase: ph, code: o.code, title: o.title, subject: o.subject, grade: o.grade, school: e?.school ?? "", teacher: e?.teacher ?? "", count: o.questions.length, points: o.questions.reduce((a, q) => a + q.points, 0), duration: o.duration_min, starts_at: o.starts_at?.toISOString() ?? null, ends_at: o.ends_at?.toISOString() ?? null, needPassword: !!o.password_hash, askNo: o.ask_no, askClass: o.ask_class, me: null };
  if (!p) return s;
  const a = await answersOf(sql as unknown as Tx, p.id); s.me = { id: p.id, name: p.full_name, finished: !!p.finished_at, by: p.finished_by, deadline: deadline(o, p.started_at), seq: Math.max(0, ...[...a.values()].map((x) => x.seq)), late: !!p.late_answers };
  if (!p.finished_at) { s.me.questions = studentView(o.questions, p.seed, { questions: o.shuffle_questions, options: o.shuffle_options, grade: o.grade }); s.me.answers = Object.fromEntries([...a].filter(([, x]) => x.answer).map(([q, x]) => [q, x.answer!])); return s; }
  if (o.show_result === "yok") return s;
  const [r] = await sql`select score::float8, max_score::float8 as max, correct, wrong, blank, partial, pending from examination_results where participant_id = ${p.id}`; if (r) s.me.result = r as unknown as Result;
  if (o.show_result === "cevaplar") { if (ph === "kapali") s.me.review = o.questions.map(({ fixed: _f, group_key: _g, ...q }) => ({ q, answer: a.get(q.id)?.answer ?? null, score: a.get(q.id)?.score ?? (a.get(q.id) ? null : 0) })); else s.me.reviewLater = true; }
  return s;
}
