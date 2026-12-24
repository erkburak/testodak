import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { baslikAyar, yeniBaslik } from "@/lib/sinav";
import { Desk } from "./masa";
export const metadata = { title: "Soru Kırp" };
export default async function Page({ searchParams }: { searchParams: Promise<{ dosya?: string; ad?: string }> }) {
  const q = await searchParams;
  const u = await requireUser(), [t] = await withUser(u.id, (tx) => tx`select institution_name, exam_defaults from teacher_settings`), d = (t?.exam_defaults ?? {}) as { sutun?: number }, b = baslikAyar.safeParse({ kurum: t?.institution_name ?? "", ogretmen: u.name, baslik: yeniBaslik(), ...d }), bas = b.success ? b.data : baslikAyar.parse({ ogretmen: u.name, baslik: yeniBaslik() });
  return <Desk uid={u.id} dosya={q.dosya?.startsWith(`${u.id}/yukleme/`) ? { path: q.dosya, ad: (q.ad ?? "Belge").slice(0, 200) } : undefined} bas={bas} sutun={d.sutun ?? 2} kitapcik={!!u.limits.kitapcik} optik={!!u.limits.optik} />;
}
