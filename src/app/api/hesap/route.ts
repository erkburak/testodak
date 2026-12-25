import { z } from "zod";
import { AppError, api, body, logEvent } from "@/lib/api";
import { json, sql, withUser } from "@/lib/db";
import { checkFile } from "@/lib/dosya";
import { baslikAyar } from "@/lib/sinav";
import { getFile, removeFiles } from "@/lib/storage";
export const PATCH = api(async (req, { user, token }) => {
  const b = await body(req, z.object({ name: z.string().trim().min(2, "Ad soyad yazın.").max(120).optional(), branch: z.string().trim().max(120).nullable().optional(), grades: z.array(z.number().int().min(1).max(12)).max(12).optional(), institution: z.string().trim().max(160).nullable().optional(), onboarded: z.boolean().optional(), logo: z.string().max(200).nullable().optional(), exam_defaults: baslikAyar.optional(), readNotifications: z.boolean().optional(), filigran_onay: z.literal(true).optional(), teacher_type: z.enum(["genel", "okul_oncesi"]).optional(), preschool: z.object({ sinif: z.string().trim().max(80), yas: z.enum(["36-48", "48-60", "60-72"]), cocuk: z.number().int().min(1, "Çocuk sayısı en az 1 olmalı.").max(60, "Çocuk sayısı en fazla 60 olabilir."), donem: z.string().trim().max(60) }).optional() }).refine((x) => !x.onboarded || x.teacher_type, "Hangi öğretmen olduğunuzu seçin."));
  if (b.logo) { if (!user.limits.filigransiz) throw new AppError("Logo ekleme ücretli paketlerde kullanılabilir.", 402); if (!b.logo.startsWith(`${user.id}/yukleme/`)) throw new AppError("Logo yolu geçersiz.", 403); const m = checkFile(await getFile(token, b.logo), 2 * 1048576); if (m !== "image/png" && m !== "image/jpeg") { await removeFiles(token, [b.logo]); throw new AppError("Logo PNG ya da JPG olmalı."); } }
  await withUser(user.id, async (tx) => {
    const p = { ...(b.name ? { full_name: b.name } : {}), ...(b.onboarded ? { onboarded_at: new Date() } : {}) }, t = { ...(b.branch !== undefined ? { branch: b.branch } : {}), ...(b.grades ? { grades: b.grades } : {}), ...(b.institution !== undefined ? { institution_name: b.institution } : {}), ...(b.logo !== undefined ? { logo_path: b.logo } : {}), ...(b.teacher_type ? { teacher_type: b.teacher_type } : {}), ...(b.preschool ? { preschool: json(b.preschool) } : {}) };
    if (Object.keys(p).length) await tx`update profiles set ${tx(p as never)} where id = ${user.id}`; if (Object.keys(t).length) await tx`update teacher_settings set ${tx(t as never)} where user_id = ${user.id}`; if (b.exam_defaults) await tx`update teacher_settings set exam_defaults = coalesce(exam_defaults, '{}'::jsonb) || ${json(b.exam_defaults)} where user_id = ${user.id}`; if (b.filigran_onay) await tx`update teacher_settings set watermark_ack_at = coalesce(watermark_ack_at, now()) where user_id = ${user.id}`; if (b.readNotifications) await tx`update notifications set read_at = now() where read_at is null`;
  });
});
/** KVKK: hesabı ve bütün içeriğini kalıcı olarak siler. */
export const DELETE = api(async (req, { user, token }) => {
  const b = await body(req, z.object({ onay: z.string() })); if (b.onay.trim().toLocaleLowerCase("tr") !== "hesabımı sil") throw new AppError('Onay için "hesabımı sil" yazın.');
  const [p] = await sql`select 1 from payments where user_id = ${user.id} limit 1`; if (p) throw new AppError("Ödeme kayıtlarının yasal saklama süresi nedeniyle hesabınız otomatik silinemiyor. testodakcom@gmail.com adresine yazın.", 409);
  const f = await sql`select name from storage.objects where bucket_id = 'dosyalar' and (storage.foldername(name))[1] = ${user.id}`; await removeFiles(token, f.map((r) => r.name)); await sql`delete from auth.users where id = ${user.id}`; await logEvent("guvenlik", "hesap silindi", {});
});
