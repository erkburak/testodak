import { notFound } from "next/navigation";
import { aiReady } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { setting } from "@/lib/settings";
import { loadExam } from "@/lib/sinav-veri";
import { ExamEditor } from "./editor";
export const metadata = { title: "Sınav editörü" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(), { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const d = await withUser(u.id, async (tx) => ({ e: await loadExam(tx, id), logo: !!(await tx`select logo_path from teacher_settings`)[0]?.logo_path })).catch((e) => { if (e instanceof AppError) notFound(); throw e; });
  return <ExamEditor initial={JSON.parse(JSON.stringify(d.e))} pro={u.limits.filigransiz} booklets={u.limits.kitapcik} hasLogo={d.logo} ai={await aiReady()} cost={(await setting("kredi_maliyetleri")).soru_uretimi} />;
}
