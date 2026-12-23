import { publicApi } from "@/lib/api";
import { sql } from "@/lib/db";
export const GET = publicApi(async (req) => {
  const g = Number(req.nextUrl.searchParams.get("sinif")) || 0, s = (req.nextUrl.searchParams.get("ders") ?? "").slice(0, 120);
  const topics = await sql`select t.id, t.name, coalesce((select jsonb_agg(jsonb_build_object('name', st.name) order by st.position) from subtopics st where st.topic_id = t.id), '[]') as subtopics, coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'code', o.code, 'text', o.description) order by o.position) from learning_objectives o where o.topic_id = t.id), '[]') as objectives
    from topics t join subjects su on su.id = t.subject_id join curriculum_versions v on v.id = su.version_id and v.active where su.grade = ${g} and su.name = ${s} order by t.position, t.name`;
  return { topics };
});
