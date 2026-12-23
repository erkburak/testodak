import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { Desk } from "./masa";
export const metadata = { title: "Soru Kırp" };
export default async function Page() {
  const u = await requireUser(), [t] = await withUser(u.id, (tx) => tx`select institution_name, exam_defaults from teacher_settings`), d = (t?.exam_defaults ?? {}) as { sutun?: number; ogretmen?: string; kurum?: string };
  return <Desk uid={u.id} kurum={d.kurum ?? t?.institution_name ?? ""} ogretmen={d.ogretmen ?? u.name} sutun={d.sutun ?? 2} kitapcik={!!u.limits.kitapcik} optik={!!u.limits.optik} />;
}
