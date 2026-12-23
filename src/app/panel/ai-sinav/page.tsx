import Link from "next/link";
import { Badge, Note, PageHead, type Tone } from "@/components/ui";
import { aiReady, NO_AI } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { setting } from "@/lib/settings";
import { ISTANBUL } from "@/lib/soru";
import { AiForm } from "./form";
export const metadata = { title: "AI Sınav Oluştur" };
const S: Record<string, [string, Tone]> = { bekliyor: ["Bekliyor", "notr"], isleniyor: ["İşleniyor", "notr"], tamamlandi: ["Tamamlandı", "iyi"], basarisiz: ["Başarısız", "kotu"], mudahale: ["Kontrol gerekiyor", "uyari"] };
export default async function Page() {
  const u = await requireUser(), ready = await aiReady(), cost = (await setting("kredi_maliyetleri")).soru_uretimi, jobs = await withUser(u.id, (tx) => tx`select id, status, created_at, payload->'params'->>'subject' as ders, payload->'params'->>'topic' as konu, payload->'params'->>'count' as n from background_jobs where type = 'soru_uretimi' and payload ? 'params' order by created_at desc limit 8`);
  return <><PageHead title="AI sınav oluştur">Bir konu yazın, metin yapıştırın ya da dosya yükleyin. Her soruyu sınava almadan önce siz denetlersiniz.</PageHead>{!ready && <Note t="uyari" className="mb-5">{NO_AI} O zamana kadar PDF’ten soru çıkarma, soru bankası ve sınav hazırlama kullanılabilir.</Note>}<AiForm ready={ready} cost={cost} credits={u.credits} />
    {jobs.length > 0 && <section className="kart mt-6 p-5"><h2 className="text-lg font-semibold">Önceki üretimler</h2><ul className="mt-2 divide-y divide-line">{jobs.map((j) => <li key={j.id}><Link href={`/panel/ai-sinav/${j.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-pine"><span>{j.ders}{j.konu ? `, ${j.konu}` : ""} <span className="text-sm text-faint">({j.n} soru, {ISTANBUL(j.created_at)})</span></span><Badge t={S[j.status][1]}>{S[j.status][0]}</Badge></Link></li>)}</ul></section>}</>;
}
