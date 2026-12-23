import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { setting } from "@/lib/settings";
import { loadQuestions } from "@/lib/sorular";
import { Result } from "./sonuc";
export const metadata = { title: "Üretilen sorular" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(), { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const d = await withUser(u.id, async (tx) => { const [j] = await tx`select id, status, message, error, result, payload->'params' as p from background_jobs where id = ${id} and type = 'soru_uretimi' and payload ? 'params'`; return j ? { j, qs: await loadQuestions(tx, j.result?.ids ?? []) } : null; }); if (!d) notFound();
  return <Result job={{ id, status: d.j.status, message: d.j.message, error: d.j.error }} p={d.j.p} qs={JSON.parse(JSON.stringify(d.qs))} cost={(await setting("kredi_maliyetleri")).soru_uretimi} />;
}
