import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { notGetir } from "@/lib/not/sunucu";
import { NotEditoru } from "./duzenle";
export const metadata = { title: "Ders notu" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(), { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const n = await notGetir(u.id, id).catch((e) => { if (e instanceof AppError) notFound(); throw e; }), [t] = await withUser(u.id, (tx) => tx`select logo_path from teacher_settings`);
  return <NotEditoru uid={u.id} ilk={n} logoVar={!!t?.logo_path} filigransiz={!!u.limits.filigransiz} />;
}
