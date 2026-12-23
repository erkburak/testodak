import { MonitorPlay, Plus } from "lucide-react";
import Link from "next/link";
import { btn } from "@/components/btn";
import { DeleteButton } from "@/components/sil";
import { Badge, Empty, Note, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { phase } from "@/lib/online-tip";
import { ISTANBUL } from "@/lib/soru";
export const metadata = { title: "Online sınavlar" };
export default async function Page() {
  const u = await requireUser(), l = await withUser(u.id, (tx) => tx`select o.id, o.code, o.title, o.status, o.starts_at, o.ends_at, o.duration_min, o.created_at, count(p.id)::int as n, count(p.finished_at)::int as done, coalesce(sum(r.pending), 0)::int as pending from online_examinations o left join examination_participants p on p.online_exam_id = o.id left join examination_results r on r.participant_id = p.id group by o.id order by o.created_at desc limit 200`);
  return <><PageHead title="Online sınavlar" action={u.limits.online && <Link href="/panel/online-sinavlar/yeni" className={btn()}><Plus className="size-4" />Yeni online sınav</Link>}>Öğrenciler hesap açmadan, kodla katılır.</PageHead>
    {!u.limits.online && <Note className="mb-5">Online sınav Öğretmen Pro planında kullanılabilir. {l.length ? "Önceki sınavlarınızın sonuçlarını görmeye devam edebilirsiniz." : ""} <Link href="/panel/abonelik" className="font-medium underline underline-offset-4">Planları gör</Link></Note>}
    <div className="kart">{l.length ? <ul className="divide-y divide-line p-2">{l.map((o) => { const p = phase(o as never); return <li key={o.id} className="flex items-center gap-1"><Link href={`/panel/online-sinavlar/${o.id}`} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-3 py-3 hover:bg-paper"><span className="min-w-0 flex-1 basis-56"><span className="block truncate font-medium">{o.title}</span><span className="text-sm text-faint">{ISTANBUL(o.starts_at ?? o.created_at)}, {o.n} öğrenci, {o.done} teslim</span></span>{o.pending > 0 && <Badge t="uyari">{o.pending} cevap değerlendirilecek</Badge>}<Badge t={p === "acik" ? "iyi" : "notr"}>{p === "acik" ? "Açık" : p === "bekliyor" ? "Başlayacak" : "Kapandı"}</Badge><span className="font-head font-semibold tracking-widest">{o.code}</span></Link><DeleteButton url={`/api/online/${o.id}`} title="Online sınavı sil" text="Katılan öğrencilerin bilgileri, cevapları ve puanları kalıcı olarak silinir." /></li>; })}</ul> : <Empty icon={<MonitorPlay />} title="Henüz online sınav yok" action={u.limits.online ? <Link href="/panel/online-sinavlar/yeni" className={btn()}>İlk online sınavı aç</Link> : <Link href="/panel/sinavlar" className={btn("ikincil")}>Sınavlarıma git</Link>}>Hazırladığınız bir sınavı seçin, kodu öğrencilerinizle paylaşın. Cevaplar kendiliğinden kaydedilip puanlanır.</Empty>}</div></>;
}
