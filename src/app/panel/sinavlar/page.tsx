import { FileText, Plus } from "lucide-react";
import Link from "next/link";
import { DeleteButton } from "@/components/sil";
import { btn } from "@/components/btn";
import { Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { ISTANBUL } from "@/lib/soru";
export const metadata = { title: "Sınavlarım" };
export default async function Page() {
  const u = await requireUser(), l = await withUser(u.id, (tx) => tx`select e.id, e.title, e.grade, e.subject, e.updated_at, (select count(*)::int from examination_questions q where q.exam_id = e.id) as n, (select string_agg(b.code, '/' order by b.code) from examination_booklets b where b.exam_id = e.id) as k from examinations e order by e.updated_at desc limit 300`);
  return <><PageHead title="Sınavlarım" action={<Link href="/panel/sinav-olustur" className={btn()}><Plus className="size-4" />Yeni sınav</Link>}>{u.limits.maks_sinav ? `${l.length} / ${u.limits.maks_sinav} sınav` : `${l.length} sınav`}</PageHead><div className="kart">{l.length ? <ul className="divide-y divide-line p-2">{l.map((e) => <li key={e.id} className="flex items-center gap-1"><Link href={`/panel/sinavlar/${e.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-3 hover:bg-paper"><FileText className="size-5 shrink-0 text-pine" /><span className="min-w-0"><span className="block truncate font-medium">{e.title}</span><span className="text-sm text-faint">{[e.grade && `${e.grade}. sınıf`, e.subject, `${e.n} soru`, e.k && `${e.k} kitapçığı`, ISTANBUL(e.updated_at)].filter(Boolean).join(", ")}</span></span></Link><DeleteButton url={`/api/sinavlar/${e.id}`} title="Sınavı sil" text="Sınav, kitapçıkları ve varsa online oturumları öğrenci sonuçlarıyla birlikte kalıcı olarak silinir. Sorular bankanızda kalır." /></li>)}</ul> : <Empty icon={<FileText />} title="Henüz sınav yok" action={<Link href="/panel/sinav-olustur" className={btn()}>İlk sınavı oluştur</Link>}>Bankanızdaki sorularla baskıya hazır bir sınav hazırlayın.</Empty>}</div></>;
}
