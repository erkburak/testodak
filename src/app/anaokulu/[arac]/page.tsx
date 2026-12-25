import type { Metadata } from "next"; import { notFound } from "next/navigation"; import { CalismaM, EtkinlikM, HaftaM, HikayeM, KesM, MateryalM, OyunM, PaketM, PanoM, VeliM } from "@/components/okuloncesi/moduller"; import { aiReady } from "@/lib/ai"; import { requireOo } from "@/lib/auth"; import { withUser } from "@/lib/db"; import { ilkAl, profil } from "@/lib/okuloncesi/sunucu";
const AD: Record<string, string> = { etkinlik: "Etkinlik Oluştur", "tema-sihirbazi": "Tema Sihirbazı", paketler: "Etkinlik Paketleri", studyo: "Materyal Stüdyosu", "calisma-kagitlari": "Çalışma Kağıtları", pano: "Sınıf Panosu", "kes-yapistir": "Kes-Yapıştır Atölyesi", oyunlar: "Eğitici Oyunlar", hikayeler: "Hikâyeler", "gunluk-plan": "Günlük Plan", "veli-asistani": "Veli Asistanı" };
type P = { params: Promise<{ arac: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const { arac } = await params; return { title: Object.hasOwn(AD, arac) ? AD[arac] : undefined }; }
export default async function Page({ params, searchParams }: P) {
  const u = await requireOo(), { arac } = await params; if (!Object.hasOwn(AD, arac)) notFound(); const [p, ai, sp] = await Promise.all([profil(u.id), aiReady(), searchParams]), ilk = ilkAl(sp, p, u.name, ai), k = JSON.stringify(sp);
  switch (arac) {
    case "etkinlik": { const l = await withUser(u.id, (tx) => tx`select id, area, code, body from preschool_objectives order by area, code limit 1000`); return <EtkinlikM key={k} ilk={ilk} kazanimlar={l.map((x) => ({ id: x.id, area: x.area, code: x.code, body: x.body }))} />; }
    case "tema-sihirbazi": return <HaftaM key={k} ilk={ilk} />; case "gunluk-plan": return <HaftaM key={k} ilk={ilk} gunluk />; case "paketler": return <PaketM key={k} ilk={ilk} />; case "studyo": return <MateryalM key={k} ilk={ilk} />; case "calisma-kagitlari": return <CalismaM key={k} ilk={ilk} />;
    case "pano": return <PanoM key={k} ilk={ilk} />; case "kes-yapistir": return <KesM key={k} ilk={ilk} />; case "oyunlar": return <OyunM key={k} ilk={ilk} />; case "hikayeler": return <HikayeM key={k} ilk={ilk} />; default: return <VeliM key={k} ilk={ilk} />;
  }
}
