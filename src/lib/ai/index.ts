import "server-only";
import { decrypt } from "../crypto";
import { sql } from "../db";
import { AppError } from "../errors";
import { setting } from "../settings";
import { AiError, callProvider, type AiRequest, type Kind } from "./providers";
export type Task = "soru_uretimi" | "gorsel_analiz" | "dogrulama" | "oo_etkinlik" | "oo_hafta" | "oo_hikaye" | "oo_calisma" | "oo_oyun" | "oo_veli";
interface Row { model: string; kind: Kind; key: string; input_usd: number | null; output_usd: number | null }
/** Göreve atanmış model, sonra yedeği. Atama yoksa etkin sağlayıcıların ilk etkin modelleri. */
async function models(task: Task): Promise<Row[]> {
  const pick = sql`m.model_id as model, p.kind, p.api_key_enc as key, m.input_usd::float8, m.output_usd::float8`;
  const a = await sql<Row[]>`select ${pick} from ai_task_models t cross join lateral (values (t.model_id, 1), (t.fallback_model_id, 2)) v(id, o) join ai_models m on m.id = v.id and m.active join ai_providers p on p.id = m.provider_id and p.active and p.api_key_enc is not null where t.task = ${task} order by v.o`;
  if (a.length) return a;
  return sql<Row[]>`select * from (select distinct on (p.id) ${pick} from ai_providers p join ai_models m on m.provider_id = p.id and m.active where p.active and p.api_key_enc is not null order by p.id, m.created_at, m.model_id) x limit 2`;
}
export const aiReady = async () => (await models("soru_uretimi")).length > 0;
export const NO_AI = "Yapay zekâ bağlantısı henüz kurulmadı. Yöneticinin bir AI sağlayıcısı eklemesi gerekiyor.";
export interface Who { userId: string | null; jobId: string | null; credits?: number }
export async function ask<T>(task: Task, req: Omit<AiRequest, "model">, who: Who, check: (d: unknown) => T): Promise<T> {
  const list = await models(task);
  if (!list.length) throw new AppError(NO_AI, 503);
  let last: unknown;
  for (const m of list) {
    const t0 = Date.now(); let i = 0, o = 0;
    const log = (ok: boolean, err: string | null) => sql`insert into ai_usage_logs (user_id, job_id, provider, model, task, input_tokens, output_tokens, cost_usd, duration_ms, success, error, credits)
      values (${who.userId}, ${who.jobId}, ${m.kind}, ${m.model}, ${task}, ${i}, ${o}, ${m.input_usd == null || m.output_usd == null ? null : (i * m.input_usd + o * m.output_usd) / 1e6}, ${Date.now() - t0}, ${ok}, ${err}, ${ok ? who.credits ?? 0 : 0})`.then(() => warnCost(who.userId)).catch((e) => console.error("AI kaydı yazılamadı", e));
    try {
      const r = await callProvider(m.kind, decrypt(m.key), { ...req, model: m.model }); i = r.input; o = r.output;
      let v: T; try { v = check(r.data); } catch { throw new AiError("Model yanıtı beklenen yapıda değil.", true, i, o); }
      await log(true, null); return v;
    } catch (e) { last = e; if (e instanceof AiError) { i = e.input || i; o = e.output || o; } await log(false, String((e as Error).message).slice(0, 500)); }
  }
  console.error("AI başarısız:", (last as Error)?.message);
  throw new AppError("Yapay zekâ servisi şu an yanıt veremedi. Kullandığınız soru hakkı geri verildi; biraz sonra tekrar deneyin.", 502);
}
/** Günlük maliyet ya da kullanıcı isteği eşiği aşılırsa yöneticilere günde bir kez bildirim gönderir. */
async function warnCost(userId: string | null) {
  const u = await setting("uyari"), day = sql`date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul'`;
  const [r] = await sql`select coalesce(sum(cost_usd), 0)::float8 as c, count(*) filter (where user_id = ${userId})::int as n from ai_usage_logs where created_at >= ${day}`;
  const say = async (title: string, text: string) => { await sql`insert into notifications (user_id, title, body, href) select id, ${title}, ${text}, '/yonetim/maliyet' from profiles p where role = 'yonetici' and not exists (select 1 from notifications n where n.user_id = p.id and n.title = ${title} and n.body = ${text} and n.created_at >= ${day})`; };
  if (r.c >= u.gunluk_maliyet_usd) await say("Günlük AI maliyet eşiği aşıldı", `Bugünkü tahmini maliyet ${u.gunluk_maliyet_usd} USD eşiğini geçti.`);
  if (userId && r.n >= u.kullanici_gunluk_istek) await say("Olağan dışı AI kullanımı", `Bir kullanıcı bugün ${u.kullanici_gunluk_istek} isteği aştı (${userId}).`);
}
