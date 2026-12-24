import "server-only";
import { randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import sharp from "sharp";
import { z } from "zod";
import type { CurrentUser } from "./auth";
import { mac } from "./crypto";
import { json, sql, withUser, type Tx } from "./db";
import { AppError } from "./errors";
import { onlineSiniri } from "./kullanim";
import { deadline, gradeAll, GRACE, phase, type OnlineQ, type Result, type Show } from "./online-tip";
import { loadExam } from "./sinav-veri";
import { extraSchema, questionIssues } from "./soru";
import { getFile } from "./storage";
export interface Online { id: string; exam_id: string; owner_id: string; code: string; title: string; grade: number | null; subject: string | null; password_hash: string | null; starts_at: Date | null; ends_at: Date | null; duration_min: number | null; shuffle_questions: boolean; shuffle_options: boolean; status: string; show_result: Show; ask_no: boolean; ask_class: boolean; questions: OnlineQ[]; created_at: Date }
export interface Participant { id: string; online_exam_id: string; owner_id: string; full_name: string; student_no: string | null; class_name: string | null; started_at: Date; finished_at: Date | null; finished_by: string | null; seed: number; last_seen_at: Date | null; resume_until: Date | null; late_answers: { q: string; v: string | null }[] | null; late_at: Date | null }
const ALPHABET = "ABCDEFGHJKLMNPRSTUVYZ23456789";
const newCode = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
export const cleanCode = (s: string) => { const c = decodeURIComponent(s).toUpperCase().replace(/[^A-Z0-9]/g, ""); if (c.length !== 6) throw new AppError("Sınav bulunamadı. Kodu kontrol edin.", 404); return c; };
export const hashPassword = (p: string) => { const s = randomBytes(16); return `${s.toString("base64url")}.${scryptSync(p, s, 32).toString("base64url")}`; };
export const checkPassword = (p: string, h: string) => { const [s, d] = h.split("."); return timingSafeEqual(scryptSync(p, Buffer.from(s, "base64url"), 32), Buffer.from(d, "base64url")); };
export const resumeHash = (online: string, code: string) => mac(`devam:${online}:${code}`);
const date = z.iso.datetime({ offset: true }).nullable().transform((v) => (v ? new Date(v) : null));
export const windowSchema = z.object({ starts_at: date, ends_at: date, duration_min: z.number().int().min(1).max(600).nullable(), show_result: z.enum(["yok", "puan", "cevaplar"]) });
export const checkWindow = (v: { starts_at: Date | null; ends_at: Date | null }) => { if (v.ends_at && +v.ends_at <= Date.now()) throw new AppError("Bitiş zamanı geçmiş bir an olamaz."); if (v.starts_at && v.ends_at && v.ends_at <= v.starts_at) throw new AppError("Bitiş zamanı başlangıçtan sonra olmalı."); };
export const passwordSchema = z.string().trim().min(4, "Sınav şifresi en az 4 karakter olmalı.").max(60);
export const publishSchema = windowSchema.extend({ exam_id: z.uuid(), password: passwordSchema.nullable(), shuffle_questions: z.boolean(), shuffle_options: z.boolean(), ask_no: z.boolean(), ask_class: z.boolean() });
export const GELISMIS = "Sınav şifresi ve karıştırma, gelişmiş test ayarlarıdır; ücretli paketlerde kullanılabilir.";
/** Soruları ve görsellerini dondurup sınavı açar. Sonraki düzenlemeler açık oturumu etkilemez. */
export async function publish(u: CurrentUser, token: string, v: z.output<typeof publishSchema>) {
  if (!u.limits.online) throw new AppError("Online sınav ücretli paketlerde kullanılabilir.", 402);
  if (!u.limits.gelismis && (v.password || v.shuffle_questions || v.shuffle_options)) throw new AppError(GELISMIS, 402);
  checkWindow(v); const e = await withUser(u.id, async (tx) => { await onlineSiniri(tx, u); return loadExam(tx, v.exam_id); });
  if (!e.items.length) throw new AppError("Sınavda soru yok. Önce soru ekleyin.");
  if (e.items.length > 200) throw new AppError("Online sınavda en fazla 200 soru olabilir.");
  const bad = e.items.map((x, i) => ({ n: i + 1, m: questionIssues(x.q) })).filter((x) => x.m.length);
  if (bad.length) throw new AppError(`Önce şu soruları tamamlayın: ${bad.slice(0, 5).map((b) => `${b.n}. soru (${b.m[0].replace(/\.$/, "").toLocaleLowerCase("tr")})`).join(", ")}${bad.length > 5 ? ` ve ${bad.length - 5} soru daha` : ""}.`);
  if (e.items.some((x) => !(x.points > 0))) throw new AppError("Her sorunun puanı sıfırdan büyük olmalı.");
  const paths: string[] = [], questions: OnlineQ[] = e.items.map(({ q, points, fixed, group_key }) => {
    const im = q.images.filter((i) => (q.use_image ? i.kind !== "ek" : i.kind !== "orijinal")), first = im.find((i) => i.kind === "orijinal");
    return { id: q.id, type: q.type, body: q.body, options: q.options, answer: q.answer, explanation: q.explanation, extra: q.extra, use_image: q.use_image, points, fixed, group_key, topic: q.topic, objective: q.objective,
      images: im.map((i) => { let n = paths.indexOf(i.path); if (n < 0) n = paths.push(i.path) - 1; return { i: n, w: i.width, h: i.height, ...(i === first && q.extra.numara ? { num: q.extra.numara } : {}) }; }) };
  });
  const files: Buffer[] = []; for (let i = 0; i < paths.length; i += 5) files.push(...await Promise.all(paths.slice(i, i + 5).map(async (p) => sharp(await getFile(token, p)).resize({ width: 1500, withoutEnlargement: true }).webp({ quality: 86 }).toBuffer())));
  for (let t = 0; ; t++) try {
    return await withUser(u.id, async (tx) => {
      await onlineSiniri(tx, u); // görseller hazırlanırken başka bir sınav açılmış olabilir
      const code = newCode(), [o] = await tx`insert into online_examinations ${tx({ exam_id: e.id, owner_id: u.id, code, title: e.title, grade: e.grade, subject: e.subject, questions: json(questions), password_hash: v.password ? hashPassword(v.password) : null, starts_at: v.starts_at, ends_at: v.ends_at, duration_min: v.duration_min, shuffle_questions: v.shuffle_questions, shuffle_options: v.shuffle_options, show_result: v.show_result, ask_no: v.ask_no, ask_class: v.ask_class, status: "yayinda" } as never)} returning id`;
      for (const [idx, data] of files.entries()) await tx`insert into online_exam_images (online_exam_id, idx, owner_id, mime, data) values (${o.id}, ${idx}, ${u.id}, 'image/webp', ${data})`;
      return { id: o.id as string, code };
    });
  } catch (err) { if ((err as { code?: string }).code !== "23505" || t > 4) throw err; }
}
const shape = (o: Online): Online => ({ ...o, questions: o.questions.map((q) => ({ ...q, extra: extraSchema.parse(q.extra ?? {}) })) });
/** RLS altında: yalnızca sahibinin sınavı. */
export async function ownOnline(tx: Tx, id: string) { const [o] = await tx<Online[]>`select * from online_examinations where id = ${id}`; if (!o) throw new AppError("Online sınav bulunamadı.", 404); return shape(o); }
export async function onlineByCode(code: string) { const [o] = await sql<Online[]>`select o.* from online_examinations o join profiles p on p.id = o.owner_id and p.status = 'aktif' where o.code = ${code} and o.status <> 'taslak'`; if (!o) throw new AppError("Sınav bulunamadı. Kodu kontrol edin.", 404); return shape(o); }
export async function answersOf(tx: Tx, pid: string) { const r = await tx`select question_id, answer, score::float8, manual, seq::float8 from examination_answers where participant_id = ${pid}`; return new Map(r.map((x) => [x.question_id as string, x as unknown as { answer: string | null; score: number | null; manual: boolean; seq: number }])); }
export async function regrade(tx: Tx, o: Online, pid: string): Promise<Result> {
  const { result: r, scores } = gradeAll(o.questions, await answersOf(tx, pid));
  await tx`update examination_answers a set score = v.s from jsonb_to_recordset(${json([...scores].map(([q, s]) => ({ q, s })))}) as v(q uuid, s numeric) where a.participant_id = ${pid} and a.question_id = v.q and a.score is distinct from v.s`;
  await tx`insert into examination_results (exam_id, participant_id, owner_id, correct, wrong, blank, partial, pending, score, max_score) values (${o.exam_id}, ${pid}, ${o.owner_id}, ${r.correct}, ${r.wrong}, ${r.blank}, ${r.partial}, ${r.pending}, ${r.score}, ${r.max})
    on conflict (participant_id) do update set correct = excluded.correct, wrong = excluded.wrong, blank = excluded.blank, partial = excluded.partial, pending = excluded.pending, score = excluded.score, max_score = excluded.max_score`;
  return r;
}
export async function finish(tx: Tx, o: Online, pid: string, by: "ogrenci" | "sure" | "ogretmen", at = new Date()) {
  const r = await tx`update examination_participants set finished_at = ${at}, finished_by = ${by} where id = ${pid} and finished_at is null`; if (r.count) await regrade(tx, o, pid);
}
/** Süresi dolmuş ama "bitir" dememiş öğrencileri kayıtlı cevaplarıyla kapatır. */
export async function finishExpired(tx: Tx, o: Online) {
  for (const p of await tx<Participant[]>`select id, started_at from examination_participants where online_exam_id = ${o.id} and finished_at is null for update`) { const d = deadline(o, p.started_at); if (d && d + GRACE * 1000 < Date.now()) await finish(tx, o, p.id, "sure", new Date(d)); }
}
export async function saveAnswers(tx: Tx, o: Online, pid: string, l: { q: string; v: string | null }[], seq: number) {
  if (l.length) await tx`insert into examination_answers ${tx(l.map((a) => ({ participant_id: pid, question_id: a.q, owner_id: o.owner_id, answer: a.v, seq })))}
    on conflict (participant_id, question_id) do update set answer = excluded.answer, seq = excluded.seq, answered_at = now() where examination_answers.seq <= excluded.seq and not examination_answers.manual`;
}
export { phase };
