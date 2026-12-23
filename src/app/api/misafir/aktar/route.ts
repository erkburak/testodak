import { cookies } from "next/headers";
import { AppError, api } from "@/lib/api";
import { sha } from "@/lib/crypto";
import { sql, withUser } from "@/lib/db";
import { createJob, kick } from "@/lib/jobs";
import { fromGen, insertQuestion } from "@/lib/sorular";
import type { GenQuestion } from "@/lib/ai/uretim";
import { putFile } from "@/lib/storage";
export const maxDuration = 300;
/** Misafirken yüklenen belgeyi hesaba taşır ve tam olarak yeniden inceler; AI sorularını bankaya ekler. */
export const POST = api(async (_r, { user, token }) => {
  const jar = await cookies(), t = jar.get("misafir")?.value; if (!t) throw new AppError("Aktarılacak deneme bulunamadı.", 404);
  const [g] = await sql`update guest_sessions set claimed_by = ${user.id} where token_hash = ${sha(t)} and claimed_by is null and expires_at > now() returning *`; if (!g) { jar.delete("misafir"); throw new AppError("Bu deneme daha önce aktarılmış ya da süresi dolmuş.", 404); }
  try {
    const ext = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" }[g.mime as string]!, path = `${user.id}/yukleme/${crypto.randomUUID()}.${ext}`; await putFile(token, path, Buffer.from(g.file), g.mime);
    const qs = (g.result?.questions ?? []) as GenQuestion[], id = await withUser(user.id, async (tx) => { for (const q of qs) await insertQuestion(tx, user.id, fromGen(q), { source: "ai", verified: q.verified, bank: true }); const [d] = await tx`insert into uploaded_documents (owner_id, name, path, mime, size_bytes) values (${user.id}, ${g.file_name || "Deneme belgesi"}, ${path}, ${g.mime}, ${g.file.length}) returning id`; return d.id as string; });
    const job = await createJob(user.id, "pdf_analiz", { documentId: id, maxPages: user.limits.maks_pdf_sayfa }, 0, ""); await sql`update uploaded_documents set job_id = ${job} where id = ${id}`; kick(job, token);
    await sql`update guest_sessions set file = null where id = ${g.id}`; await sql`delete from guest_images where guest_id = ${g.id}`; jar.delete("misafir"); return { id, questions: qs.length };
  } catch (e) { await sql`update guest_sessions set claimed_by = null where id = ${g.id}`; throw e; }
});
