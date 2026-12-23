import { cookies } from "next/headers";
import { AppError, publicApi } from "@/lib/api";
import { sha } from "@/lib/crypto";
import { sql } from "@/lib/db";
export const GET = publicApi(async (_r, { params }) => {
  const t = (await cookies()).get("misafir")?.value ?? "", [r] = await sql`select i.data from guest_images i join guest_sessions g on g.id = i.guest_id where g.token_hash = ${sha(t)} and g.expires_at > now() and i.idx = ${Number(params.no) | 0}`; if (!r) throw new AppError("Görsel bulunamadı.", 404);
  return new Response(new Uint8Array(r.data), { headers: { "content-type": "image/png", "cache-control": "private, max-age=3600" } });
});
