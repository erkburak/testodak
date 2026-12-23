import { z } from "zod";
import { api, body } from "@/lib/api";
import { withUser } from "@/lib/db";
import { insertQuestion } from "@/lib/sorular";
import { searchParams, searchQuestions } from "@/lib/soru-ara";
import { questionInput } from "@/lib/soru";
export const GET = api(async (req, { user }) => searchQuestions(user.id, searchParams.parse(Object.fromEntries(req.nextUrl.searchParams))));
export const POST = api(async (req, { user }) => { const b = await body(req, z.object({ question: questionInput })); return { id: await withUser(user.id, (tx) => insertQuestion(tx, user.id, b.question, { source: "elle", bank: true })) }; });
