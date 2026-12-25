import "server-only";
import { after } from "next/server";
import { json, sql, withUser } from "./db";
import { AppError } from "./errors";
import type { Part } from "./ai/providers";
import { genParams, generate, rewrite } from "./ai/uretim";
import { ooSema, ooYaz } from "./ai/okuloncesi";
import { analyze, pageText, ScanPause, type Analysis, type Resume } from "./pdf/pipeline";
import { fromGen, insertQuestion, loadQuestions } from "./sorular";
import { getFile } from "./storage";
import { setting } from "./settings";
import { checkFile } from "./dosya";
export interface Job { id: string; user_id: string | null; guest_id: string | null; type: "pdf_analiz" | "soru_uretimi" | "okul_oncesi"; status: "bekliyor" | "isleniyor" | "tamamlandi" | "basarisiz" | "mudahale"; progress: number; message: string; payload: Record<string, never> & { [k: string]: unknown }; result: Record<string, unknown> | null; error: string | null; credit_key: string | null; attempts: number }
interface Env { job: Job; token: string; resume: Resume; step: (progress: number, message: string) => Promise<void> }
interface Done { result: Record<string, unknown>; status?: "tamamlandi" | "mudahale"; refund?: number; message?: string }
/** Yapay zekâ sorusu hakkını düşer ve işi kuyruğa alır; hak yetmezse iş hiç oluşmaz. */
export async function createJob(user: string, type: Job["type"], payload: unknown, soru: number, desc: string): Promise<string> {
  const id = crypto.randomUUID(), key = soru > 0 ? `is:${id}` : null;
  await sql.begin(async (tx) => {
    const [n] = await tx`select count(*)::int as n from background_jobs where user_id = ${user} and status in ('bekliyor','isleniyor')`; if (n.n >= 5) throw new AppError("Devam eden 5 işleminiz var. Birinin bitmesini bekleyin.", 429);
    if (key) { const [r] = await tx`select credit_spend(${user}, ${soru}, ${key}, ${desc}) as r`; if (r.r === "yetersiz") throw new AppError(`Bu ayki yapay zekâ sorusu hakkınız yetmiyor. Bu işlem ${soru} soru kullanır. Paketinizi Aboneliğim sayfasından görebilirsiniz.`, 402); if (r.r === "gunluk_limit") throw new AppError("Bugünkü yapay zekâ sınırınıza ulaştınız. Yarın devam edebilirsiniz.", 402); if (r.r !== "tamam") throw new AppError("İşlem başlatılamadı. Tekrar deneyin."); }
    await tx`insert into background_jobs (id, user_id, type, payload, credit_key, message) values (${id}, ${user}, ${type}, ${json(payload)}, ${key}, 'Sırada')`;
  });
  return id;
}
export const kick = (id: string, token: string) => after(() => runJob(id, token));
/** İşi kiralar: aynı işi iki süreç aynı anda çalıştıramaz; yarım kalan iş kira dolunca yeniden alınır. */
export async function runJob(id: string, token: string) {
  const [job] = await sql<Job[]>`update background_jobs set status = 'isleniyor', attempts = attempts + 1, lease_until = now() + interval '3 minutes', message = case when payload ? 'ocr' then message else 'Başlatılıyor' end where id = ${id} and (status = 'bekliyor' or (status = 'isleniyor' and lease_until < now())) returning *`;
  if (!job) return;
  const lease = 300, saved = (job.payload.ocr ?? {}) as unknown as Record<string, [string, number, number, number, number][]>; let fresh = 0;
  const resume: Resume = { deadline: Date.now() + (Number(process.env.OCR_SURE_MS) || 170_000), known: new Map(Object.entries(saved).map(([k, l]) => [+k, l.map(([text, x, y, w, h]) => ({ text, box: { x, y, w, h } }))])),
    async save(no, words) { const r = (v: number) => Math.round(v * 100) / 100, l = words.map((w) => [w.text, r(w.box.x), r(w.box.y), r(w.box.w), r(w.box.h)]); fresh++; await sql`update background_jobs set payload = payload || jsonb_build_object('ocr', coalesce(payload->'ocr', '{}'::jsonb) || jsonb_build_object(${String(no)}::text, ${json(l)}::jsonb)) where id = ${id}`; } };
  const step = async (p: number, m: string) => { await sql`update background_jobs set progress = greatest(progress, ${Math.min(99, Math.round(p))}), message = ${m}, lease_until = now() + ${lease} * interval '1 second' where id = ${id}`; };
  try {
    if (job.attempts > 2) throw new AppError("İşlem iki kez yarıda kaldı. Daha küçük bir dosyayla yeniden deneyin.");
    const env = { job, token, step, resume }, r: Done = job.guest_id ? await guest(env) : job.type === "okul_oncesi" ? await okulOncesi(env) : await soru(env);
    await sql.begin(async (tx) => {
      await tx`update background_jobs set status = ${r.status ?? "tamamlandi"}, progress = 100, message = ${r.message ?? "Tamamlandı"}, result = ${json(r.result)}, finished_at = now(), lease_until = null, payload = payload - 'ocr' where id = ${id}`;
      if (r.refund && job.credit_key) await tx`select credit_refund(${job.credit_key}, ${r.refund}, 'Üretilemeyen sorular için iade')`;
    });
  } catch (e) {
    // İlerleme oldukça deneme hakkı harcanmaz; durum yoklaması işi hemen yeniden başlatır.
    if (e instanceof ScanPause && fresh) { await sql`update background_jobs set status = 'bekliyor', attempts = 0, lease_until = null, message = 'Taranmış sayfalar okunuyor, kaldığı yerden sürecek' where id = ${id}`; return; }
    const known = e instanceof AppError; if (!known) console.error("iş hatası", id, e);
    await sql.begin(async (tx) => {
      await tx`update background_jobs set status = 'basarisiz', error = ${known ? e.message : "İşlem sırasında beklenmeyen bir hata oluştu."}, message = 'Başarısız', finished_at = now(), lease_until = null, payload = payload - 'ocr' where id = ${id}`;
      if (job.credit_key) await tx`select credit_refund(${job.credit_key}, null, 'Başarısız işlem iadesi')`;
      if (!known) await tx`insert into activity_logs (user_id, category, action, detail) values (${job.user_id}, 'hata', ${"arka plan: " + job.type}, ${json({ is: id, mesaj: String((e as Error).message).slice(0, 500) })})`;
    });
  }
}
const seen = (i: number, n: number, scanned: boolean) => `${i}/${n} sayfa incelendi${scanned ? " (taranmış sayfalar biraz uzun sürer)" : ""}`;
/** Metin katmanı varsa metin, yoksa sayfa görüntüsü gönderilir. */
async function sourceParts(a: Analysis): Promise<Part[]> {
  const text = a.pages.filter((p) => p.source !== "yok").map((p) => pageText(p)).join("\n\n").slice(0, 40000), parts: Part[] = [];
  if (text.length > 300) parts.push({ text: `<kaynak>\n${text}\n</kaynak>` });
  if (text.length <= 300 || a.pages.length <= 3) for (const p of a.pages.slice(0, 6)) parts.push({ image: a.previews.get(p.no)!, mime: "image/webp" });
  return parts;
}
async function soru({ job, token, step, resume }: Env): Promise<Done> {
  const uid = job.user_id!, who = { userId: uid, jobId: job.id };
  if (job.payload.questionId) {
    const [q] = await withUser(uid, (tx) => loadQuestions(tx, [job.payload.questionId as string])); if (!q) throw new AppError("Soru bulunamadı.");
    await step(20, "Soru yeniden yazılıyor"); return { result: { suggestion: await rewrite(q, job.payload.mode as "yenile", who) } };
  }
  const p = genParams.parse(job.payload.params); let parts: Part[] = [];
  if (job.payload.path) { await step(5, "Kaynak okunuyor"); const d = await getFile(token, job.payload.path as string); parts = await sourceParts(await analyze(d, checkFile(d), { maxPages: Number(job.payload.maxPages) || 10, resume, onPage: (i, n, s) => step(5 + (i / n) * 8, seen(i, n, s)) })); }
  const ids = (job.payload.questionIds as string[] | undefined) ?? [];
  const avoid = await withUser(uid, async (tx) => { const src = await loadQuestions(tx, ids); if (src.length) parts.push({ text: `<kaynak>\nÖrnek sorular (aynı becerileri ölçen yeni sorular yaz):\n${src.map((q) => `- ${q.body}\n${q.options.map((o) => `${o.label}) ${o.body}`).join(" ")}`).join("\n")}\n</kaynak>` });
    return [...src.map((q) => q.body), ...(await tx`select body from questions where subject = ${p.subject} and grade = ${p.grade} order by created_at desc limit 40`).map((r) => r.body as string)]; });
  await step(15, "Sorular yazılıyor");
  const qs = await generate(p, parts, avoid, who, (n) => step(15 + (n / p.count) * 80, `${n}/${p.count} soru hazır`));
  if (!qs.length) throw new AppError("Uygun soru üretilemedi. Konuyu biraz daha açık yazıp yeniden deneyin.");
  const out = await withUser(uid, async (tx) => { const r: string[] = []; for (const q of qs) r.push(await insertQuestion(tx, uid, fromGen(q), { source: "ai", verified: q.verified, bank: false })); return r; });
  const miss = p.count - qs.length;
  return { result: { ids: out, requested: p.count }, refund: miss, message: miss ? `${qs.length} soru hazır; ${miss} soru ölçütleri karşılamadığı için elendi ve hakkınıza geri eklendi` : `${qs.length} soru hazır` };
}
async function okulOncesi({ job, step }: Env): Promise<Done> { await step(15, "Öneri yazılıyor"); return { result: { oneri: await ooYaz(ooSema.parse(job.payload), { userId: job.user_id, jobId: job.id }) }, message: "Öneri hazır" }; }
async function guest({ job, step, resume }: Env): Promise<Done> {
  const gid = job.guest_id!, [g] = await sql`select * from guest_sessions where id = ${gid}`, m = await setting("misafir"), p = genParams.parse({ ...g.params, types: ["coktan_secmeli"] });
  await step(5, "Dosya inceleniyor"); const a = await analyze(g.file, g.mime, { maxPages: m.maks_sayfa, resume, onPage: (i, n, s) => step(5 + (i / n) * 35, seen(i, n, s)) });
  await sql`delete from guest_images where guest_id = ${gid}`; const crops = [];
  for (const [k, q] of a.result.questions.slice(0, 8).entries()) { const c = await a.store.crop(q.regions); await sql`insert into guest_images values (${gid}, ${k}, ${c.png})`; crops.push({ no: q.number, w: c.w, h: c.h, page: q.regions[0].page, options: q.options.length, low: q.cropConfidence < 0.7 }); }
  let questions: unknown[] = [], note: string | null = null; await step(50, "Yeni sorular yazılıyor");
  try { questions = await generate(p, await sourceParts(a), a.result.questions.map((q) => q.text), { userId: null, jobId: job.id }); } catch (e) { note = e instanceof AppError ? (e.status === 503 ? "Yapay zekâ ile soru üretimi şu an açık değil. Dosyanızdaki soruları ayırma ve kırpma sonucu aşağıda." : "Yapay zekâ şu an yanıt vermedi. Dosyanızdaki soruların kırpma sonucu aşağıda.") : "Yeni sorular üretilemedi."; }
  const result = { crops, found: a.result.questions.length, questions, note, warnings: a.result.warnings.map((w) => w.replace("planınızın sınırı", "deneme sınırı")) };
  await sql`update guest_sessions set result = ${json(result)} where id = ${gid}`;
  if (!crops.length && !questions.length) throw new AppError(note ? `Dosyada numaralı soru bulunamadı. ${note.split(".")[0]}.` : "Dosyada numaralı soru bulunamadı.");
  return { result: {} };
}
