import { z } from "zod";
import { AppError, api, body, uuid } from "@/lib/api";
import { aiReady, NO_AI } from "@/lib/ai";
import { withUser } from "@/lib/db";
import { createJob, kick } from "@/lib/jobs";
import { setting } from "@/lib/settings";
import { loadQuestions } from "@/lib/sorular";
export const maxDuration = 300;
export const POST = api(async (req, { user, params, token }) => {
  const { mode } = await body(req, z.object({ mode: z.enum(["yenile", "kolay", "orta", "zor"]) })), id = uuid(params.id); if (!(await aiReady())) throw new AppError(NO_AI, 503);
  const [q] = await withUser(user.id, (tx) => loadQuestions(tx, [id])); if (!q) throw new AppError("Soru bulunamadı.", 404); if (q.body.trim().length < 5) throw new AppError("Bu sorunun metni yok. Önce görselden metin çıkarın.");
  const job = await createJob(user.id, "soru_uretimi", { questionId: id, mode }, (await setting("kredi_maliyetleri")).soru_uretimi, "Soruyu yeniden yazma"); kick(job, token); return { job };
});
