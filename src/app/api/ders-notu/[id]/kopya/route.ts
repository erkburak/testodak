import { AppError, api, uuid } from "@/lib/api";
import { withUser } from "@/lib/db";
export const POST = api(async (_r, { user, params }) => { const [r] = await withUser(user.id, (tx) => tx`insert into lesson_notes (owner_id, title, subject, grade, topic, doc) select owner_id, left(title, 190) || ' (kopya)', subject, grade, topic, doc from lesson_notes where id = ${uuid(params.id)} returning id`); if (!r) throw new AppError("Ders notu bulunamadı.", 404); return { id: r.id }; });
