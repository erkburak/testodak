import { randomInt } from "node:crypto";
import { z } from "zod";
import { AppError, body, ipKey, limit, publicApi } from "@/lib/api";
import { json, sql } from "@/lib/db";
import { katilimciSiniri } from "@/lib/kullanim";
import { clearSeat, seat, setSeat, studentState } from "@/lib/katil";
import { checkPassword, cleanCode, finish, onlineByCode, resumeHash, saveAnswers } from "@/lib/online";
import { deadline, GRACE, phase, validAnswer } from "@/lib/online-tip";
// Bir okulun bütün öğrencileri aynı IP'den gelebilir; sınırlar sınıf büyüklüğüne göre geniş tutulur.
const find = async (req: Parameters<typeof ipKey>[0], kod: string) => { await limit(`kod:${ipKey(req)}`, 3000, 600); return onlineByCode(cleanCode(kod)); };
export const GET = publicApi(async (req, { params }) => studentState(await find(req, params.kod)));
const join = z.object({ name: z.string().trim().min(3, "Adınızı ve soyadınızı yazın.").max(100).transform((s) => s.replace(/\s+/g, " ")), no: z.string().trim().max(20).optional(), cls: z.string().trim().max(20).optional(), password: z.string().max(60).optional() });
export const POST = publicApi(async (req, { params }) => {
  const o = await find(req, params.kod), b = await body(req, z.union([z.object({ devam: z.string().regex(/^\d{6}$/, "Devam kodu 6 rakamdan oluşur.") }), join])), ip = ipKey(req);
  if ("devam" in b) {
    await limit(`devam:${o.id}`, 100, 900, "Çok fazla deneme yapıldı. Öğretmeninize haber verin."); await limit(`devam:${o.id}:${ip}`, 15, 900, "Çok fazla deneme yapıldı. Öğretmeninize haber verin.");
    const h = await setSeat(o.code), ok = await sql.begin(async (tx) => {
      const [p] = await tx`select id, started_at from examination_participants where online_exam_id = ${o.id} and resume_hash = ${resumeHash(o.id, b.devam)} and resume_until > now() for update`; if (!p) return "yok"; const d = deadline(o, p.started_at); if (phase(o) !== "acik" || (d && d <= Date.now())) return "sure";
      await tx`update examination_participants set token_hash = ${h}, resume_hash = null, resume_until = null, finished_at = null, finished_by = null where id = ${p.id}`; await tx`delete from examination_results where participant_id = ${p.id}`; return "tamam";
    });
    if (ok !== "tamam") { await clearSeat(o.code); throw new AppError(ok === "yok" ? "Devam kodu yanlış ya da süresi dolmuş. Öğretmeninizden yeni kod isteyin." : "Sınav süreniz dolmuş."); }
    return studentState(o);
  }
  if (await seat(o)) return studentState(o);
  const ph = phase(o); if (ph !== "acik") throw new AppError(ph === "bekliyor" ? "Sınav henüz başlamadı." : "Bu sınav kapanmış.");
  if (o.ask_no && !b.no) throw new AppError("Okul numaranızı yazın."); if (o.ask_class && !b.cls) throw new AppError("Sınıfınızı yazın.");
  await limit(`katil:${ip}`, 400, 600);
  if (o.password_hash && !checkPassword(b.password ?? "", o.password_hash)) { await limit(`sifre:${o.id}:${ip}`, 80, 600, "Çok fazla yanlış şifre denendi. Biraz bekleyin."); throw new AppError("Sınav şifresi yanlış."); }
  const h = await setSeat(o.code);
  try { await sql.begin(async (tx) => { await tx`select 1 from online_examinations where id = ${o.id} for no key update`; await katilimciSiniri(tx, o.id, o.owner_id); await tx`insert into examination_participants ${tx({ online_exam_id: o.id, owner_id: o.owner_id, full_name: b.name, student_no: (o.ask_no && b.no) || null, class_name: (o.ask_class && b.cls) || null, token_hash: h, seed: randomInt(1, 2 ** 31 - 1), started_at: new Date(), last_seen_at: new Date() })}`; }); }
  catch (e) { await clearSeat(o.code); if ((e as { code?: string }).code === "23505") throw new AppError("Bu numarayla sınava zaten girilmiş. Başka cihazdan sürdürmek için öğretmeninizden devam kodu isteyin.", 409); throw e; }
  return studentState(o);
});
/** Otomatik kayıt, bağlantı yoklaması ve sınavı bitirme aynı uçtan geçer. */
export const PUT = publicApi(async (req, { params }) => {
  const b = await body(req, z.object({ answers: z.array(z.object({ q: z.uuid(), v: z.string().max(5000).nullable() })).max(200), seq: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER), bitir: z.boolean().default(false) })), o = await onlineByCode(cleanCode(params.kod));
  const qs = new Map(o.questions.map((q) => [q.id, q])), l = [...new Map(b.answers.filter((a) => qs.has(a.q) && (a.v === null || validAnswer(qs.get(a.q)!, a.v, o.grade))).map((a) => [a.q, a])).values()];
  const s = await seat(o); if (!s) throw new AppError("Sınav oturumunuz bulunamadı.", 404); await limit(`kayit:${s.id}`, 150, 60);
  return sql.begin(async (tx) => {
    const p = await seat(o, tx as unknown as typeof sql, true); if (!p) throw new AppError("Sınav oturumunuz bulunamadı.", 404);
    const d = deadline(o, p.started_at), over = o.status === "kapali" || (d !== null && d + GRACE * 1000 < Date.now());
    if (!p.finished_at && !over) {
      await saveAnswers(tx, o, p.id, l, b.seq); await tx`update examination_participants set last_seen_at = now() where id = ${p.id}`;
      if (b.bitir) await finish(tx, o, p.id, d && d <= Date.now() ? "sure" : "ogrenci"); return { finished: b.bitir, deadline: d, now: Date.now() };
    }
    if (!p.finished_at) await finish(tx, o, p.id, o.status === "kapali" ? "ogretmen" : "sure", d ? new Date(Math.min(d, Date.now())) : new Date());
    // Süre bittikten sonra ulaşan cevaplar kaybolmaz, ama kendiliğinden de sayılmaz: karar öğretmenindir.
    const cur = new Map((await tx`select question_id, answer from examination_answers where participant_id = ${p.id}`).map((r) => [r.question_id, r.answer])), late = l.filter((a) => (cur.get(a.q) ?? null) !== a.v);
    if (late.length && p.finished_by !== "ogrenci") { const m = new Map((p.late_answers ?? []).map((a) => [a.q, a])); for (const a of late) m.set(a.q, a); await tx`update examination_participants set late_answers = ${json([...m.values()])}, late_at = now() where id = ${p.id}`; }
    return { finished: true, late: late.length > 0, deadline: d, now: Date.now() };
  });
});
export const DELETE = publicApi(async (_r, { params }) => { await clearSeat(cleanCode(params.kod)); });
