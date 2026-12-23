import { z } from "zod";
import { AppError, api, body, limit } from "@/lib/api";
import { sql, withUser } from "@/lib/db";
import { checkFile } from "@/lib/dosya";
import { createJob, kick } from "@/lib/jobs";
import { setting } from "@/lib/settings";
import { getFile, removeFiles } from "@/lib/storage";
export const maxDuration = 300;
/** Dosya tarayıcıdan doğrudan depoya yüklenir; içeriği burada doğrulanmadan işlenmez. */
export const POST = api(async (req, { user, token }) => {
  const b = await body(req, z.object({ name: z.string().trim().min(1).max(200), path: z.string().max(200) }));
  if (!new RegExp(`^${user.id}/yukleme/[\\w-]+\\.(pdf|jpg|jpeg|png|webp)$`).test(b.path)) throw new AppError("Dosya yolu geçersiz.", 403);
  await limit(`belge:${user.id}`, 30, 3600, "Bir saatte en fazla 30 dosya yükleyebilirsiniz.");
  const data = await getFile(token, b.path); let mime: string; try { mime = checkFile(data); } catch (e) { await removeFiles(token, [b.path]); throw e; }
  const [d] = await withUser(user.id, (tx) => tx`insert into uploaded_documents (owner_id, name, path, mime, size_bytes) values (${user.id}, ${b.name}, ${b.path}, ${mime}, ${data.length}) returning id`);
  try {
    const cost = (await setting("kredi_maliyetleri")).pdf_sayfa, job = await createJob(user.id, "pdf_analiz", { documentId: d.id, maxPages: user.limits.maks_pdf_sayfa }, cost, `Belge inceleme: ${b.name}`);
    await sql`update uploaded_documents set job_id = ${job} where id = ${d.id}`; kick(job, token); return { id: d.id, job };
  } catch (e) { await sql`delete from uploaded_documents where id = ${d.id}`; await removeFiles(token, [b.path]); throw e; }
});
