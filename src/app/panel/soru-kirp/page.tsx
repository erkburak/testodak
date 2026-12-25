import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { kullanim } from "@/lib/kullanim";
import { acilisBasligi } from "@/lib/sinav";
import { Desk } from "./masa";
export const metadata = { title: "Sınav Kağıdı Hazırla" };
export default async function Page({ searchParams }: { searchParams: Promise<{ taslak?: string }> }) {
  const { taslak } = await searchParams, u = await requireUser(), { t, k, n } = await withUser(u.id, async (tx) => ({ t: (await tx`select institution_name, exam_defaults from teacher_settings`)[0], k: await kullanim(tx), n: (await tx`select count(*)::int as n from exam_drafts`)[0].n as number })), d = (t?.exam_defaults ?? {}) as { sutun?: number; imza?: boolean }, bas = { ...acilisBasligi(d, t?.institution_name ?? "", u.name), imza: d.imza ?? !!u.name };
  return <Desk key={taslak ?? ""} ac={taslak && /^[0-9a-f-]{36}$/.test(taslak) ? taslak : null} uid={u.id} taslakSayi={n} bas={bas} sutun={d.sutun ?? 2} sinir={{ soru: u.limits.maks_soru, paket: u.planName, dolu: u.limits.aylik_sinav > 0 && k.sinav >= u.limits.aylik_sinav ? u.limits.aylik_sinav : 0 }} filigranSil={!!u.limits.filigran_sil} filigranOnay={u.filigranOnay} kitapcik={!!u.limits.kitapcik} optik={!!u.limits.optik} />;
}
