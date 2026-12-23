import { Users } from "lucide-react";
import Link from "next/link";
import { btn } from "@/components/btn";
import { Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { encKey, listStudents } from "@/lib/rapor/veri";
import { StudentList } from "./liste";
export const metadata = { title: "Öğrenciler" };
export default async function Page() {
  const u = await requireUser(), l = await listStudents(u.id);
  return <><PageHead title="Öğrenciler">Sınavlara katılan öğrenciler kendiliğinden eklenir; ayrıca liste girmeniz gerekmez. Eşleştirme okul numarasıyla yapılır.</PageHead><div className="kart overflow-hidden">{l.length ? <StudentList rows={l.map((s) => ({ ...s, key: encKey(s.key) }))} /> : <Empty icon={<Users />} title="Henüz öğrenci yok" action={<><Link href="/panel/online-sinavlar" className={btn()}>Online sınav aç</Link><Link href="/panel/optik-okuyucu" className={btn("ikincil")}>Optik kâğıt okut</Link></>}>Öğrenciler ilk sınavlarını tamamladığında burada listelenir.</Empty>}</div></>;
}
