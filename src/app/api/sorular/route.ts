import { z } from "zod";
import { api, body } from "@/lib/api";
import { withUser } from "@/lib/db";
import { insertQuestion } from "@/lib/sorular";
import { questionInput } from "@/lib/soru";
/** Sınav editöründe elle yazılan soru; ardından sınavın listesine eklenir. */
export const POST = api(async (req, { user }) => { const b = await body(req, z.object({ question: questionInput })); return { id: await withUser(user.id, (tx) => insertQuestion(tx, user.id, b.question, { source: "elle" })) }; });
