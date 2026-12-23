import { cookies } from "next/headers";
import { AppError, ipKey, limit, publicApi } from "@/lib/api";
import { genParams, type GenQuestion } from "@/lib/ai/uretim";
import { sha, token } from "@/lib/crypto";
import { json, sql } from "@/lib/db";
import { checkFile } from "@/lib/dosya";
import { kick } from "@/lib/jobs";
import { fromGen } from "@/lib/sorular";
import { setting } from "@/lib/settings";
export const maxDuration = 300;
export const POST = publicApi(async (req) => {
  const s = await setting("misafir"); if (!s.acik) throw new AppError("Kayıtsız deneme şu an kapalı. Ücretsiz hesap açarak devam edebilirsiniz.", 403);
  if (+(req.headers.get("content-length") ?? 0) > (s.maks_mb + 0.3) * 1048576) throw new AppError(`Denemede dosya en fazla ${s.maks_mb} MB olabilir.`, 413);
  const f = await req.formData().catch(() => null), file = f?.get("dosya"); if (!f || !(file instanceof File)) throw new AppError("Bir PDF ya da fotoğraf seçin.");
  const p = genParams.parse({ grade: +String(f.get("sinif")), subject: String(f.get("ders") ?? ""), count: Math.min(s.maks_soru, Math.max(1, +String(f.get("adet")) || 3)), types: ["coktan_secmeli"], topic: "" });
  const data = Buffer.from(await file.arrayBuffer()), mime = checkFile(data, s.maks_mb * 1048576), ip = ipKey(req);
  await limit(`misafir:${ip}`, s.gunluk, 86400, `Kayıtsız deneme günde ${s.gunluk} kezle sınırlı. Ücretsiz hesap açarak devam edebilirsiniz.`); await limit("misafir:toplam", 300, 86400, "Deneme yoğunluğu sınıra ulaştı. Ücretsiz hesap açarak devam edebilirsiniz.");
  const t = token(), id = crypto.randomUUID();
  await sql.begin(async (tx) => { await tx`insert into guest_sessions (id, token_hash, ip_hash, file_name, mime, file, params) values (${id}, ${sha(t)}, ${ip}, ${file.name.slice(0, 200)}, ${mime}, ${data}, ${json(p)})`; const [j] = await tx`insert into background_jobs (guest_id, type, message) values (${id}, 'pdf_analiz', 'Sırada') returning id`; await tx`update guest_sessions set job_id = ${j.id} where id = ${id}`; kick(j.id, ""); });
  (await cookies()).set("misafir", t, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 86400 });
});
export const GET = publicApi(async () => {
  const t = (await cookies()).get("misafir")?.value; if (!t) return { status: "yok" };
  const [r] = await sql`select j.id, j.status, j.progress, j.message, j.error, g.result, g.file_name, g.claimed_by is not null as claimed, (j.status = 'bekliyor' and j.created_at < now() - interval '20 seconds') or (j.status = 'isleniyor' and j.lease_until < now()) as stale from guest_sessions g join background_jobs j on j.id = g.job_id where g.token_hash = ${sha(t)} and g.expires_at > now()`;
  if (!r) return { status: "yok" }; if (r.stale) kick(r.id, ""); return { status: r.status, progress: r.progress, message: r.message, error: r.error, result: r.result && { ...r.result, questions: (r.result.questions ?? []).map((q: GenQuestion) => ({ ...fromGen(q), verified: q.verified })) }, name: r.file_name, claimed: r.claimed };
});
