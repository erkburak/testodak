import { z } from "zod";
import sharp from "sharp";
import { AppError, api, body, uuid } from "@/lib/api";
import { dropImages, recrop, saveCrop, syncQuestion } from "@/lib/belge";
import { json, withUser } from "@/lib/db";
import { checkFile } from "@/lib/dosya";
import { aiReady, NO_AI } from "@/lib/ai";
import { createJob, kick } from "@/lib/jobs";
import { setting } from "@/lib/settings";
import { getFile, putFile } from "@/lib/storage";
export const maxDuration = 300;
const n = z.number().finite();
export const PATCH = api(async (req, { user, params, token }) => {
  const id = uuid(params.id), b = await body(req, z.object({ body: z.string().max(8000).optional(), options: z.array(z.object({ label: z.enum(["A", "B", "C", "D", "E"]), text: z.string().max(2000) })).max(5).optional(), answer: z.string().max(200).nullable().optional(), number: z.number().int().min(1).max(999).optional(), checked: z.boolean().optional(),
    regions: z.array(z.object({ page: z.number().int().min(1), x: n, y: n, w: n, h: n })).min(1).max(6).optional(), trim: z.boolean().default(false), image: z.string().max(200).optional() }));
  const x = await withUser(user.id, async (tx) => (await tx`select e.*, d.path as doc_path from extracted_questions e join uploaded_documents d on d.id = e.document_id where e.id = ${id}`)[0]); if (!x) throw new AppError("Soru bulunamadı.", 404);
  if (b.regions) { const old = await saveCrop(user.id, id, await recrop(token, user.id, { path: x.doc_path }, b.regions, b.number ?? x.number, b.trim)); await dropImages(token, user.id, [old]); }
  if (b.image) {
    if (!new RegExp(`^${user.id}/yukleme/[\\w-]+\\.\\w+$`).test(b.image)) throw new AppError("Görsel yolu geçersiz.", 403);
    const d = await getFile(token, b.image); if (checkFile(d) === "application/pdf") throw new AppError("Bir görsel seçin (JPG, PNG, WEBP).");
    const { data: png, info } = await sharp(d, { limitInputPixels: 60e6 }).rotate().resize({ width: 2200, height: 3000, fit: "inside", withoutEnlargement: true }).flatten({ background: "#fff" }).trim({ background: "#fff", threshold: 20, margin: 12 }).png().toBuffer({ resolveWithObject: true });
    const path = `${user.id}/soru/${crypto.randomUUID()}.png`; await putFile(token, path, png, "image/png");
    await withUser(user.id, async (tx) => { await tx`update extracted_questions set image_path = ${path}, image_w = ${info.width}, image_h = ${info.height}, crop_confidence = 1, analysis = coalesce(analysis, '{}') - 'numara' where id = ${id}`; await syncQuestion(tx, id); }); await dropImages(token, user.id, [x.image_path, b.image]);
  }
  await withUser(user.id, async (tx) => {
    const s = { ...(b.body !== undefined ? { body: b.body, text_confidence: 1 } : {}), ...(b.options ? { options: json(b.options) } : {}), ...(b.answer !== undefined ? { answer: b.answer } : {}), ...(b.number ? { number: b.number } : {}), ...(b.checked ? { crop_confidence: 1, warnings: [] } : {}) };
    if (Object.keys(s).length) { await tx`update extracted_questions set ${tx(s as never)} where id = ${id}`; await syncQuestion(tx, id); }
  });
});
/** Görselden metin çıkarma (AI). */
export const POST = api(async (_q, { user, params, token }) => {
  const id = uuid(params.id); if (!(await aiReady())) throw new AppError(NO_AI, 503);
  const [x] = await withUser(user.id, (tx) => tx`select number from extracted_questions where id = ${id}`); if (!x) throw new AppError("Soru bulunamadı.", 404);
  const job = await createJob(user.id, "gorsel_metin", { extractedId: id }, (await setting("kredi_maliyetleri")).gorsel_metin, `${x.number}. sorunun metnini çıkarma`); kick(job, token); return { job };
});
