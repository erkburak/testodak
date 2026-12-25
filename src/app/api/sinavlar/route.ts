import { z } from "zod";
import { api, body } from "@/lib/api";
import { withUser } from "@/lib/db";
import { createExam } from "@/lib/sinav-veri";
export const POST = api(async (req, { user }) => { const b = await body(req, z.object({ title: z.string().trim().min(1, "Sınav adı yazın.").max(200), grade: z.number().int().min(1).max(12).nullable().default(null), subject: z.string().max(120).nullable().default(null), duration: z.number().int().min(1).max(600).nullable().default(null), ids: z.array(z.uuid()).max(200).default([]), points: z.number().min(0).max(100).nullish() })); return { id: await withUser(user.id, (tx) => createExam(tx, user, b)) }; });
