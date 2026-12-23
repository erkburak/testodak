import { Users } from "lucide-react";
import Link from "next/link";
import { btn } from "@/components/btn";
import { Empty, PageHead } from "@/components/ui";
export const metadata = { title: "Öğrenciler" };
export default function Page() { return <><PageHead title="Öğrenciler" /><div className="kart"><Empty icon={<Users />} title="Bu bölüm hazırlanıyor" action={<Link href="/panel/sinavlar" className={btn("ikincil")}>Sınavlarıma git</Link>}>Sınıf listeleri ve öğrencinin zaman içindeki gelişimi burada olacak. Online sınava katılan öğrencilerin sonuçlarını Online Sınavlar bölümünde görebilirsiniz.</Empty></div></>; }
