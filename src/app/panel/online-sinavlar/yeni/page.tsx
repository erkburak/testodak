import Link from "next/link";
import { FileText } from "lucide-react";
import { btn } from "@/components/btn";
import { Empty, Note, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { PublishForm } from "./form";
export const metadata = { title: "Yeni online sınav" };
export default async function Page({ searchParams }: { searchParams: Promise<{ sinav?: string }> }) {
  const u = await requireUser(), { sinav } = await searchParams, l = await withUser(u.id, (tx) => tx`select e.id, e.title, e.duration_min, count(q.question_id)::int as n from examinations e join examination_questions q on q.exam_id = e.id group by e.id order by e.updated_at desc limit 300`);
  return <><PageHead title="Yeni online sınav">Sorular yayınladığınız andaki hâliyle uygulanır. Sınavı sonradan düzenlemeniz açık oturumu değiştirmez.</PageHead>{!u.limits.online ? <Note>Online sınav paketinizde bulunmuyor. <Link href="/panel/abonelik" className="font-medium underline underline-offset-4">Planları gör</Link></Note> : l.length ? <PublishForm gelismis={u.limits.gelismis} exams={l.map((e) => ({ id: e.id, title: e.title, n: e.n, duration: e.duration_min }))} initial={l.some((e) => e.id === sinav) ? sinav! : l[0].id} /> : <div className="kart"><Empty icon={<FileText />} title="Önce bir sınav hazırlayın" action={<Link href="/panel/soru-kirp" className={btn()}>Sınav kağıdı hazırla</Link>}>Online uygulamak için içinde soru olan bir sınav gerekir.</Empty></div>}</>;
}
