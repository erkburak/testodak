import { Plus, ScanLine } from "lucide-react";
import Link from "next/link";
import { btn } from "@/components/btn";
import { DeleteButton } from "@/components/sil";
import { Badge, Empty, Note, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { ISTANBUL } from "@/lib/soru";
export const metadata = { title: "Optik okuyucu" };
export default async function Page() {
  const u = await requireUser(), l = await withUser(u.id, (tx) => tx`select f.id, f.title, f.created_at, jsonb_array_length(f.layout->'items') as n, count(s.id)::int as scans, count(s.id) filter (where s.status = 'bekliyor')::int as wait from optical_forms f left join optical_scans s on s.form_id = f.id group by f.id order by f.created_at desc limit 200`);
  return <><PageHead title="Optik okuyucu" action={u.limits.optik && <Link href="/panel/optik-okuyucu/yeni" className={btn()}><Plus className="size-4" />Yeni optik form</Link>}>Formu yazdırın, işaretlenen kâğıtları telefon kamerasıyla ya da toplu dosyayla okutun.</PageHead>
    {!u.limits.optik && <Note className="mb-5">Optik okuyucu Öğretmen Pro planında kullanılabilir. {l.length ? "Önceki sonuçlarınızı görmeye devam edebilirsiniz." : ""} <Link href="/panel/abonelik" className="font-medium underline underline-offset-4">Planları gör</Link></Note>}
    <div className="kart">{l.length ? <ul className="divide-y divide-line p-2">{l.map((f) => <li key={f.id} className="flex items-center gap-1"><Link href={`/panel/optik-okuyucu/${f.id}`} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-3 py-3 hover:bg-paper"><span className="min-w-0 flex-1 basis-56"><span className="block truncate font-medium">{f.title}</span><span className="text-sm text-faint">{ISTANBUL(f.created_at)}, {f.n} soru, {f.scans} kâğıt</span></span>{f.wait > 0 && <Badge t="uyari">{f.wait} kâğıt kontrol bekliyor</Badge>}</Link><DeleteButton url={`/api/optik/${f.id}`} title="Optik formu sil" text="Okutulan kâğıtların görüntüleri, öğrenci bilgileri ve puanlar kalıcı olarak silinir. Basılmış formlar artık okunamaz." /></li>)}</ul> : <Empty icon={<ScanLine />} title="Henüz optik form yok" action={u.limits.optik ? <Link href="/panel/optik-okuyucu/yeni" className={btn()}>İlk optik formu oluştur</Link> : <Link href="/panel/sinavlar" className={btn("ikincil")}>Sınavlarıma git</Link>}>Hazırladığınız bir sınav için ya da yalnızca cevap anahtarı girerek form oluşturabilirsiniz.</Empty>}</div></>;
}
