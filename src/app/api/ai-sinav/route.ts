import { z } from "zod";
import { AppError, api, body } from "@/lib/api";
import { aiReady, NO_AI } from "@/lib/ai";
import { genParams } from "@/lib/ai/uretim";
import { createJob, kick } from "@/lib/jobs";
import { setting } from "@/lib/settings";
export const maxDuration = 300;
export const POST = api(async (req, { user, token }) => {
  const b = await body(req, z.object({ params: genParams, path: z.string().max(200).nullish(), questionIds: z.array(z.uuid()).max(20).default([]) }));
  if (b.path && !new RegExp(`^${user.id}/yukleme/[\\w-]+\\.\\w+$`).test(b.path)) throw new AppError("Dosya yolu geçersiz.", 403);
  if (!b.path && !b.questionIds.length && !b.params.topic && !b.params.notes && !b.params.objective) throw new AppError("Konu, kazanım, metin ya da dosya ekleyin.");
  if (!(await aiReady())) throw new AppError(NO_AI, 503);
  const unit = (await setting("kredi_maliyetleri")).soru_uretimi, job = await createJob(user.id, "soru_uretimi", { ...b, unit, maxPages: user.limits.maks_pdf_sayfa }, unit * b.params.count, `${b.params.count} soru üretimi: ${b.params.subject}`);
  kick(job, token); return { job };
});
