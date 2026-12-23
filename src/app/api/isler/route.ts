import { api } from "@/lib/api";
import { sql } from "@/lib/db";
import { kick } from "@/lib/jobs";
export const maxDuration = 300;
export const GET = api(async (_r, { user, token }) => {
  const l = await sql`select id, type, status, progress, message, error, payload->>'documentId' as "documentId", payload->>'questionId' as "questionId", finished_at, coalesce((status = 'bekliyor' and created_at < now() - interval '20 seconds') or (status = 'isleniyor' and lease_until < now()), false) as stale from background_jobs where user_id = ${user.id} and (status in ('bekliyor','isleniyor') or finished_at > now() - interval '3 minutes') order by created_at desc limit 8`;
  // Öğretmen belge sayfasından ayrılmış olsa da yarıda kalan iş sürer.
  for (const j of l) if (j.stale) kick(j.id, token); return l.map(({ stale: _s, ...j }) => j);
});
