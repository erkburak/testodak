import { AppError, publicApi } from "@/lib/api";
import { same } from "@/lib/crypto";
import { sql } from "@/lib/db";
import { finishExpired, onlineByCode } from "@/lib/online";
/** Günlük bakım: süresi dolan misafir dosyaları, yarım kalmış işler, eski kayıtlar. */
export const GET = publicApi(async (req) => {
  const s = process.env.CRON_SECRET; if (!s || !same(req.headers.get("authorization") ?? "", `Bearer ${s}`)) throw new AppError("Yetkisiz.", 401);
  const g = await sql`delete from guest_sessions where expires_at < now()`;
  const j = await sql`update background_jobs set status = 'basarisiz', error = 'İşlem zamanında tamamlanamadı.', finished_at = now() where status in ('bekliyor','isleniyor') and created_at < now() - interval '6 hours' returning credit_key, payload->>'documentId' as doc`;
  for (const r of j) { if (r.credit_key) await sql`select credit_refund(${r.credit_key}, null, 'Tamamlanamayan işlem iadesi')`; if (r.doc) await sql`update uploaded_documents set status = 'basarisiz' where id = ${r.doc}`; }
  // Süresi dolan ama kapanmamış online sınav oturumları
  for (const o of await sql`select distinct o.code from online_examinations o join examination_participants p on p.online_exam_id = o.id and p.finished_at is null join profiles u on u.id = o.owner_id and u.status = 'aktif'`) { const x = await onlineByCode(o.code); await sql.begin((tx) => finishExpired(tx, x)); }
  await sql`delete from activity_logs where category = 'hata' and created_at < now() - interval '90 days'`; return { misafir: g.count, is: j.length };
});
