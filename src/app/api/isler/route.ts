import { api } from "@/lib/api";
import { sql } from "@/lib/db";
export const GET = api(async (_r, { user }) => sql`select id, type, status, progress, message, error, payload->>'documentId' as "documentId", payload->>'questionId' as "questionId", finished_at from background_jobs where user_id = ${user.id} and (status in ('bekliyor','isleniyor') or finished_at > now() - interval '3 minutes') order by created_at desc limit 8`);
