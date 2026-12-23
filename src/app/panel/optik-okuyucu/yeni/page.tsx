import Link from "next/link";
import { Note, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { NewForm } from "./form";
export const metadata = { title: "Yeni optik form" };
export default async function Page({ searchParams }: { searchParams: Promise<{ sinav?: string }> }) {
  const u = await requireUser(), { sinav } = await searchParams, l = await withUser(u.id, (tx) => tx`select e.id, e.title, (select count(*)::int from examination_questions q where q.exam_id = e.id) as n, (select string_agg(code, ', ' order by code) from examination_booklets b where b.exam_id = e.id) as codes from examinations e where exists (select 1 from examination_questions q where q.exam_id = e.id) order by e.updated_at desc limit 300`);
  return <><PageHead title="Yeni optik form">Cevap anahtarı ve kitapçık sıraları formu oluşturduğunuz andaki hâliyle saklanır.</PageHead>{u.limits.optik ? <NewForm exams={l.map((e) => ({ id: e.id, title: e.title, n: e.n, codes: e.codes }))} initial={l.some((e) => e.id === sinav) ? sinav! : l[0]?.id ?? ""} /> : <Note>Optik okuyucu Öğretmen Pro planında kullanılabilir. <Link href="/panel/abonelik" className="font-medium underline underline-offset-4">Planları gör</Link></Note>}</>;
}
