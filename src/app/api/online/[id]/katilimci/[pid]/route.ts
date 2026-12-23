import { randomInt } from "node:crypto";
import { z } from "zod";
import { AppError, api, body, uuid } from "@/lib/api";
import { withUser, type Tx } from "@/lib/db";
import { answersOf, finish, ownOnline, regrade, resumeHash, saveAnswers, type Participant } from "@/lib/online";
import { deadline, phase } from "@/lib/online-tip";
const load = async (tx: Tx, id: string, pid: string, lock = false) => { const o = await ownOnline(tx, id), [p] = lock ? await tx<Participant[]>`select * from examination_participants where id = ${pid} and online_exam_id = ${id} for update` : await tx<Participant[]>`select * from examination_participants where id = ${pid} and online_exam_id = ${id}`; if (!p) throw new AppError("Öğrenci bulunamadı.", 404); return { o, p }; };
const detail = async (tx: Tx, id: string, pid: string) => { const { o, p } = await load(tx, id, pid), a = await answersOf(tx, pid), late = new Map((p.late_answers ?? []).map((x) => [x.q, x.v])); return { id: p.id, name: p.full_name, no: p.student_no, cls: p.class_name, finished: !!p.finished_at, late_at: p.late_at, items: o.questions.map((q) => ({ q, answer: a.get(q.id)?.answer ?? null, score: a.has(q.id) ? a.get(q.id)!.score : 0, manual: a.get(q.id)?.manual ?? false, ...(late.has(q.id) ? { late: late.get(q.id) } : {}) })) }; };
export const GET = api(async (_r, { user, params }) => withUser(user.id, (tx) => detail(tx, uuid(params.id), uuid(params.pid))));
export const POST = api(async (req, { user, params }) => {
  const id = uuid(params.id), pid = uuid(params.pid), b = await body(req, z.discriminatedUnion("islem", [z.object({ islem: z.literal("bitir") }), z.object({ islem: z.literal("devam") }), z.object({ islem: z.literal("gec"), kabul: z.boolean() }), z.object({ islem: z.literal("puanla"), q: z.uuid(), score: z.number().min(0).max(1000).nullable() })]));
  return withUser(user.id, async (tx) => {
    const { o, p } = await load(tx, id, pid, true);
    if (b.islem === "bitir") await finish(tx, o, pid, "ogretmen");
    if (b.islem === "devam") {
      const d = deadline(o, p.started_at); if (phase(o) !== "acik" || (d && d <= Date.now())) throw new AppError("Öğrencinin süresi dolmuş. Önce sınavın süresini ya da bitiş zamanını uzatın.");
      const code = String(randomInt(0, 1e6)).padStart(6, "0"); await tx`update examination_participants set resume_hash = ${resumeHash(id, code)}, resume_until = now() + interval '15 minutes' where id = ${pid}`; return { code };
    }
    if (b.islem === "gec") {
      if (b.kabul && p.late_answers) { const m = await answersOf(tx, pid); await saveAnswers(tx, o, pid, p.late_answers, Math.max(0, ...[...m.values()].map((x) => x.seq)) + 1); }
      await tx`update examination_participants set late_answers = null, late_at = null where id = ${pid}`; if (p.finished_at) await regrade(tx, o, pid);
    }
    if (b.islem === "puanla") {
      const q = o.questions.find((x) => x.id === b.q); if (!q) throw new AppError("Soru bulunamadı.", 404); if (!p.finished_at) throw new AppError("Öğrenci sınavı bitirmeden puan verilemez."); if (b.score !== null && b.score > q.points) throw new AppError(`Bu soru en fazla ${q.points.toLocaleString("tr-TR")} puan.`);
      await tx`insert into examination_answers (participant_id, question_id, owner_id, score, manual) values (${pid}, ${q.id}, ${user.id}, ${b.score}, ${b.score !== null}) on conflict (participant_id, question_id) do update set score = excluded.score, manual = excluded.manual`; await regrade(tx, o, pid);
    }
    return detail(tx, id, pid);
  });
});
export const DELETE = api(async (_r, { user, params }) => { const r = await withUser(user.id, (tx) => tx`delete from examination_participants where id = ${uuid(params.pid)} and online_exam_id = ${uuid(params.id)}`); if (!r.count) throw new AppError("Öğrenci bulunamadı.", 404); });
