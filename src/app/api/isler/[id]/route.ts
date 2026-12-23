import { AppError, api, uuid } from "@/lib/api";
import { sql } from "@/lib/db";
import { kick } from "@/lib/jobs";
export const maxDuration = 300;
export const GET = api(async (_r, { user, params, token }) => {
  const [j] = await sql`select id, type, status, progress, message, result, error, payload->>'documentId' as "documentId", (status = 'bekliyor' and created_at < now() - interval '20 seconds') or (status = 'isleniyor' and lease_until < now()) as stale from background_jobs where id = ${uuid(params.id)} and user_id = ${user.id}`;
  if (!j) throw new AppError("İşlem bulunamadı.", 404); if (j.stale) kick(j.id, token); return j;
});
