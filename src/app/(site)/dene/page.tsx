import "katex/dist/katex.min.css";
import { SubjectsProvider } from "@/components/mufredat";
import { Note } from "@/components/ui";
import { aiReady } from "@/lib/ai";
import { sql } from "@/lib/db";
import { setting } from "@/lib/settings";
import { Try } from "./deneme";
export const dynamic = "force-dynamic";
export const metadata = { title: "Kayıt olmadan dene", description: "Bir sınav PDF’i ya da soru fotoğrafı yükleyin, soruların ayrılmış hâlini kayıt olmadan görün.", alternates: { canonical: "/dene" } };
export default async function Page() { const [s, ready, sub] = await Promise.all([setting("misafir"), aiReady(), sql`select s.grade, s.name from subjects s join curriculum_versions v on v.id = s.version_id and v.active order by s.grade, s.position`]); return <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8"><h1 className="text-4xl font-bold">Kendi sınavınızla deneyin</h1><p className="mt-3 mb-8 max-w-2xl text-lg text-soft">Dosyanızın ilk {s.maks_sayfa} sayfasını inceler, {ready ? `sorularını ayırır ve aynı konudan en fazla ${s.maks_soru} yeni soru yazarız` : "sorularını tek tek ayırırız"}. Sonuç bu tarayıcıda 24 saat kalır.</p>{s.acik ? <SubjectsProvider value={sub.map((x) => ({ grade: x.grade, name: x.name }))}><Try mb={s.maks_mb} max={s.maks_soru} ready={ready} /></SubjectsProvider> : <Note>Kayıtsız deneme şu an kapalı. Ücretsiz hesap açarak devam edebilirsiniz.</Note>}</div>; }
