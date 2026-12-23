import { AppError, api, uuid } from "@/lib/api";
import { withUser } from "@/lib/db";
export const GET = api(async (_r, { user, params }) => {
  const [r] = await withUser(user.id, (tx) => tx`select data, mime from online_exam_images where online_exam_id = ${uuid(params.id)} and idx = ${Number(params.no) | 0}`); if (!r) throw new AppError("Görsel bulunamadı.", 404);
  return new Response(new Uint8Array(r.data), { headers: { "content-type": r.mime, "cache-control": "private, max-age=86400" } });
});
