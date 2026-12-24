import { api, body, limit } from "@/lib/api";
import { json, withUser } from "@/lib/db";
import { notSema } from "@/lib/not/model";
import { yollariDenetle } from "@/lib/not/sunucu";
export const POST = api(async (req, { user }) => {
  const b = await body(req, notSema); yollariDenetle(b.doc, user.id); await limit(`not:${user.id}`, 60, 3600, "Kısa sürede çok fazla ders notu oluşturdunuz. Biraz sonra yeniden deneyin.");
  const [r] = await withUser(user.id, (tx) => tx`insert into lesson_notes (owner_id, title, subject, grade, topic, doc) values (${user.id}, ${b.title}, ${b.subject}, ${b.grade}, ${b.topic}, ${json(b.doc)}) returning id`); return { id: r.id };
});
