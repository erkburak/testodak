import { ArrowLeft, ScanLine } from "lucide-react";
import Link from "next/link";
import { DeleteButton } from "@/components/sil";
import { PdfUpload } from "@/components/pdf-yukle";
import { AutoRefresh } from "@/components/yenile";
import { Badge, Empty, PageHead, type Tone } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { ISTANBUL } from "@/lib/soru";
export const metadata = { title: "Taranmış belgeler" };
const S: Record<string, [string, Tone]> = { bekliyor: ["Bekliyor", "notr"], isleniyor: ["İşleniyor", "notr"], tamamlandi: ["Tamamlandı", "iyi"], basarisiz: ["Başarısız", "kotu"], mudahale: ["Kontrol gerekiyor", "uyari"] };
export default async function Page() {
  const u = await requireUser(), docs = await withUser(u.id, (tx) => tx`select d.id, d.name, d.status, d.created_at, d.page_count, count(e.id)::int as n from uploaded_documents d left join extracted_questions e on e.document_id = d.id group by d.id order by d.created_at desc limit 100`);
  return <><Link href="/panel/soru-kirp" className="mb-2 inline-flex items-center gap-1.5 text-sm text-soft hover:text-ink"><ArrowLeft className="size-4" />Soru Kırp</Link><PageHead title="Taranmış belgeler">Metni seçilemeyen taramalar ve fotoğraflar burada okunur, sorular sizin için bulunur. {u.limits.maks_pdf_sayfa ? `Planınızda belge başına ${u.limits.maks_pdf_sayfa} sayfa işlenir.` : ""} Diğer dosyalarda Soru Kırp daha hızlıdır.</PageHead><PdfUpload />
    <AutoRefresh on={docs.some((d) => ["bekliyor", "isleniyor"].includes(d.status))} />
    <section className="kart mt-6">{docs.length ? <ul className="divide-y divide-line p-2">{docs.map((d) => <li key={d.id} className="flex items-center gap-1"><Link href={`/panel/pdf/${d.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-3 hover:bg-paper"><ScanLine className="size-5 shrink-0 text-rose" /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{d.name}</span><span className="text-sm text-faint">{ISTANBUL(d.created_at)}{d.page_count ? `, ${d.page_count} sayfa, ${d.n} soru` : ""}</span></span><Badge t={S[d.status][1]}>{S[d.status][0]}</Badge></Link><DeleteButton url={`/api/belgeler/${d.id}`} title="Belgeyi sil" text="Yüklenen dosya ve onaylanmamış kırpımlar silinir. Bankaya eklediğiniz sorular kalır." /></li>)}</ul> : <Empty icon={<ScanLine />} title="Henüz belge yüklemediniz">Yüklediğiniz sınavlar burada listelenir.</Empty>}</section></>;
}
