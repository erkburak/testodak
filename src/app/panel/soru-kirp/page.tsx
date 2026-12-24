import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { kullanim } from "@/lib/kullanim";
import { acilisBasligi } from "@/lib/sinav";
import { Desk } from "./masa";
export const metadata = { title: "Sınav Kağıdı Hazırla" };
export default async function Page({ searchParams }: { searchParams: Promise<{ dosya?: string; ad?: string }> }) {
  const q = await searchParams;
  const u = await requireUser(), { t, k } = await withUser(u.id, async (tx) => ({ t: (await tx`select institution_name, exam_defaults from teacher_settings`)[0], k: await kullanim(tx) })), d = (t?.exam_defaults ?? {}) as { sutun?: number }, bas = acilisBasligi(d, t?.institution_name ?? "", u.name);
  return <Desk uid={u.id} dosya={q.dosya?.startsWith(`${u.id}/yukleme/`) ? { path: q.dosya, ad: (q.ad ?? "Belge").slice(0, 200) } : undefined} bas={bas} sutun={d.sutun ?? 2} sinir={{ soru: u.limits.maks_soru, paket: u.planName, dolu: u.limits.aylik_sinav > 0 && k.sinav >= u.limits.aylik_sinav ? u.limits.aylik_sinav : 0 }} kitapcik={!!u.limits.kitapcik} optik={!!u.limits.optik} />;
}
