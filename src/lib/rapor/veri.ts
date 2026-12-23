import "server-only";
import { withUser, type Tx } from "../db";
import { AppError } from "../errors";
import { plain } from "../markup";
import { finishExpired, ownOnline } from "../online";
import { isBlank, type OnlineQ } from "../online-tip";
import { gradeScan, type OptLayout } from "../optik/not";
import { build, className, objectivesOf, pct, studentKeys, topicsOf, type Group, type Per, type Report, type RItem, type RRow } from "./hesap";
const dy = (a: string) => (a === "Doğru" ? "D" : a === "Yanlış" ? "Y" : a);
async function online(tx: Tx, id: string, only?: string[]): Promise<{ items: RItem[]; rows: RRow[] }> {
  const o = await ownOnline(tx, id); await finishExpired(tx, o);
  const items = o.questions.map((q): RItem => ({ id: q.id, label: q.use_image ? "Görsel soru" : plain(q.body).replace(/\s+/g, " ").slice(0, 140), topic: q.topic, objective: q.objective, points: q.points, answer: q.type === "coktan_secmeli" || q.type === "dogru_yanlis" ? dy(q.answer) : "", options: q.type === "coktan_secmeli" ? (q.options.length ? q.options.map((x) => x.label) : "ABCDE".slice(0, (o.grade ?? 0) >= 9 ? 5 : 4).split("")) : q.type === "dogru_yanlis" ? ["D", "Y"] : [] }));
  const r = await tx`select p.id, p.full_name, p.student_no, p.class_name, p.finished_at, x.score::float8, x.max_score::float8 as max, x.correct, x.wrong, x.blank, x.partial, x.pending from examination_participants p join examination_results x on x.participant_id = p.id where p.online_exam_id = ${id} and p.finished_at is not null ${only ? tx`and p.id in ${tx(only)}` : tx``}`;
  const a = r.length ? await tx`select participant_id, question_id, answer, score::float8 from examination_answers where participant_id in ${tx(r.map((x) => x.id))}` : [], by = new Map(a.map((x) => [`${x.participant_id}|${x.question_id}`, x]));
  return { items, rows: r.map((p) => ({ id: p.id, src: "online", source: id, title: o.title, name: p.full_name, no: p.student_no, cls: p.class_name, score: p.score, max: p.max, correct: p.correct, wrong: p.wrong, blank: p.blank, partial: p.partial, pending: p.pending, at: p.finished_at.toISOString(), per: Object.fromEntries(o.questions.map((q: OnlineQ): [string, Per] => { const x = by.get(`${p.id}|${q.id}`), blank = isBlank(q, x?.answer), choice = q.type === "coktan_secmeli" || q.type === "dogru_yanlis"; return [q.id, { r: x ? (x.score === null ? null : q.points ? x.score / q.points : 0) : 0, a: blank ? "" : choice ? dy(x!.answer) : "", blank: blank && !x?.score }]; })) })) };
}
async function optik(tx: Tx, id: string, only?: string[]): Promise<{ items: RItem[]; rows: RRow[] }> {
  const [f] = await tx`select title, layout from optical_forms where id = ${id}`; if (!f) throw new AppError("Optik form bulunamadı.", 404); const l = f.layout as OptLayout, ids = l.items.map((q, i) => q.q ?? `${id}:${i}`);
  const items = l.items.map((q, i): RItem => ({ id: ids[i], label: "", topic: q.topic ?? null, objective: q.objective ?? null, points: q.points, answer: q.answer, options: q.k === "harf" ? "ABCDE".slice(0, q.n).split("") : q.k === "dy" ? ["D", "Y"] : [] }));
  const r = await tx`select id, student_no, student_name, class_name, reading, manual, created_at from optical_scans where form_id = ${id} and status = 'tamam' ${only ? tx`and id in ${tx(only)}` : tx``}`;
  return { items, rows: r.map((s) => { const g = gradeScan(l, s.reading, s.manual); return { id: s.id, src: "optik", source: id, title: f.title, name: s.student_name, no: s.student_no, cls: s.class_name, score: g.score, max: g.max, correct: g.correct, wrong: g.wrong, blank: g.blank, partial: g.partial, pending: g.pending, at: s.created_at.toISOString(), per: Object.fromEntries(g.per.map((p): [string, Per] => { const q = l.items[p.i], m = s.manual[p.i]; return [ids[p.i], { r: p.got === "bekliyor" ? null : p.got === "dogru" || p.got === "iptal" ? 1 : p.got === "puan" ? (q.points ? m / q.points : 0) : 0, a: q.k === "yok" ? "" : p.a, blank: p.got === "bos" }]; })) }; }) };
}
/** Aynı sorunun online ve optik kayıtları birleşir; metin online kopyadan, iptal bilgisi optik anahtardan gelir. */
const mergeItems = (l: RItem[][]) => { const m = new Map<string, RItem>(); for (const i of l.flat()) { const x = m.get(i.id); m.set(i.id, x ? { ...x, label: x.label || i.label, topic: x.topic ?? i.topic, objective: x.objective ?? i.objective, answer: x.answer || i.answer } : i); } return [...m.values()]; };
export interface ReportHead { key: string; title: string; subject: string | null; grade: number | null; sources: { src: "online" | "optik"; id: string; title: string }[] }
export const KEY = /^(sinav|online|optik)-([0-9a-f-]{36})$/i;
export async function loadReport(uid: string, key: string, cls?: string | null): Promise<{ head: ReportHead; report: Report; allClasses: string[] }> {
  const m = key.match(KEY); if (!m) throw new AppError("Rapor bulunamadı.", 404); const [, kind, id] = m;
  return withUser(uid, async (tx) => {
    const on = kind === "optik" ? [] : await tx`select id, title, subject, grade from online_examinations where ${kind === "sinav" ? tx`exam_id = ${id}` : tx`id = ${id}`} order by created_at`, op = kind === "online" ? [] : await tx`select id, title, subject, grade from optical_forms where ${kind === "sinav" ? tx`exam_id = ${id}` : tx`id = ${id}`} order by created_at`;
    const [e] = kind === "sinav" ? await tx`select title, subject, grade from examinations where id = ${id}` : [on[0] ?? op[0]]; if (!e) throw new AppError("Rapor bulunamadı.", 404);
    const parts = []; for (const o of on) parts.push(await online(tx, o.id)); for (const o of op) parts.push(await optik(tx, o.id)); const rows = parts.flatMap((p) => p.rows), items = mergeItems(parts.filter((p) => p.rows.length).map((p) => p.items)), all = build(rows, items);
    return { head: { key, title: e.title, subject: e.subject, grade: e.grade, sources: [...on.map((o) => ({ src: "online" as const, id: o.id, title: o.title })), ...op.map((o) => ({ src: "optik" as const, id: o.id, title: o.title }))] }, report: cls ? build(rows, items, cls) : all, allClasses: all.classes.map((c) => c.name) };
  });
}
/** Yalnızca puan satırları: listeler ve öğrenci eşleştirmesi için. */
async function light(tx: Tx) {
  const r = await tx`select p.id, 'online' as src, o.id as source, o.exam_id, o.title, p.full_name as name, p.student_no as no, p.class_name as cls, x.score::float8, x.max_score::float8 as max, x.correct, x.wrong, x.blank, x.partial, x.pending, p.finished_at as at from examination_participants p join online_examinations o on o.id = p.online_exam_id join examination_results x on x.participant_id = p.id where p.finished_at is not null
    union all select s.id, 'optik', f.id, f.exam_id, f.title, s.student_name, s.student_no, s.class_name, x.score::float8, x.max_score::float8, x.correct, x.wrong, x.blank, x.partial, x.pending, s.created_at from optical_scans s join optical_forms f on f.id = s.form_id join examination_results x on x.scan_id = s.id`;
  return r.map((x) => ({ ...x, at: x.at.toISOString(), per: {} })) as unknown as (RRow & { exam_id: string | null })[];
}
export interface ReportLine { key: string; title: string; n: number; avg: number | null; waiting: number; at: string; online: boolean; optik: boolean }
export const listReports = (uid: string): Promise<ReportLine[]> => withUser(uid, async (tx) => {
  const g = new Map<string, RRow[]>(); for (const r of await light(tx)) { const k = r.exam_id ? `sinav-${r.exam_id}` : `${r.src}-${r.source}`; g.set(k, [...(g.get(k) ?? []), r]); }
  return [...g].map(([key, l]) => { const p = l.map(pct).filter((x) => x !== null); return { key, title: l.reduce((a, b) => (a.at > b.at ? a : b)).title, n: l.length, avg: p.length ? p.reduce((a, b) => a + b, 0) / p.length : null, waiting: l.length - p.length, at: l.map((r) => r.at).sort().at(-1)!, online: l.some((r) => r.src === "online"), optik: l.some((r) => r.src === "optik") }; }).sort((a, b) => b.at.localeCompare(a.at));
});
export interface Student { key: string; name: string | null; no: string | null; cls: string | null; n: number; avg: number | null; at: string }
function students(l: RRow[]): (Student & { rows: RRow[] })[] {
  const k = studentKeys(l), g = new Map<string, RRow[]>(); for (const r of l) g.set(k.get(r.id)!, [...(g.get(k.get(r.id)!) ?? []), r]);
  return [...g].map(([key, x]) => { const s = x.sort((a, b) => b.at.localeCompare(a.at)), p = s.map(pct).filter((v) => v !== null); return { key, name: s.find((r) => r.name)?.name ?? null, no: s.find((r) => r.no)?.no ?? null, cls: className(s.find((r) => r.cls)?.cls ?? null), n: s.length, avg: p.length ? p.reduce((a, b) => a + b, 0) / p.length : null, at: s[0].at, rows: s }; });
}
export const listStudents = (uid: string): Promise<Student[]> => withUser(uid, async (tx) => students(await light(tx)).map(({ rows: _, ...s }) => s).sort((a, b) => (a.cls ?? "~").localeCompare(b.cls ?? "~", "tr", { numeric: true }) || (a.name ?? a.no ?? "").localeCompare(b.name ?? b.no ?? "", "tr", { numeric: true })));
export const encKey = (k: string) => Buffer.from(k).toString("base64url");
const decKey = (k: string) => { const s = Buffer.from(k, "base64url").toString("utf8"); if (!/^[nax]:/.test(s)) throw new AppError("Öğrenci bulunamadı.", 404); return s; };
export interface StudentReport extends Student { rows: (RRow & { pct: number | null })[]; topics: Group[]; objectives: Group[] }
export const loadStudent = (uid: string, enc: string): Promise<StudentReport> => withUser(uid, async (tx) => {
  const key = decKey(enc), s = students(await light(tx)).find((x) => x.key === key); if (!s) throw new AppError("Öğrenci bulunamadı.", 404);
  const src = new Map<string, { src: "online" | "optik"; ids: string[] }>(); for (const r of s.rows) { const x = src.get(r.source) ?? { src: r.src, ids: [] }; x.ids.push(r.id); src.set(r.source, x); }
  const parts = []; for (const [id, x] of src) parts.push(await (x.src === "online" ? online : optik)(tx, id, x.ids)); const rows = parts.flatMap((p) => p.rows).sort((a, b) => a.at.localeCompare(b.at)), items = mergeItems(parts.map((p) => p.items));
  return { ...s, rows: rows.map((r) => ({ ...r, pct: pct(r) })), topics: topicsOf(rows, items), objectives: objectivesOf(rows, items) };
});
/** KVKK: öğrencinin bütün sınav kayıtlarını siler; silinecek kâğıt görüntülerini döndürür. */
export const deleteStudent = (uid: string, enc: string): Promise<string[]> => withUser(uid, async (tx) => {
  const key = decKey(enc), s = students(await light(tx)).find((x) => x.key === key); if (!s) throw new AppError("Öğrenci bulunamadı.", 404); const on = s.rows.filter((r) => r.src === "online").map((r) => r.id), op = s.rows.filter((r) => r.src === "optik").map((r) => r.id);
  if (on.length) await tx`delete from examination_participants where id in ${tx(on)}`; return op.length ? (await tx`delete from optical_scans where id in ${tx(op)} returning path`).map((r) => r.path as string).filter(Boolean) : [];
});
