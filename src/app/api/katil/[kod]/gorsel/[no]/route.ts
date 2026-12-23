import { AppError, publicApi } from "@/lib/api";
import { sql } from "@/lib/db";
import { seat } from "@/lib/katil";
import { cleanCode, onlineByCode } from "@/lib/online";
export const GET = publicApi(async (_r, { params }) => {
  const o = await onlineByCode(cleanCode(params.kod)); if (!(await seat(o))) throw new AppError("Görsel bulunamadı.", 404);
  const [r] = await sql`select data, mime from online_exam_images where online_exam_id = ${o.id} and idx = ${Number(params.no) | 0}`; if (!r) throw new AppError("Görsel bulunamadı.", 404);
  return new Response(new Uint8Array(r.data), { headers: { "content-type": r.mime, "cache-control": "private, max-age=86400" } });
});
