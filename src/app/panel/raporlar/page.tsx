import { BarChart3 } from "lucide-react";
import Link from "next/link";
import { btn } from "@/components/btn";
import { Empty, PageHead } from "@/components/ui";
export const metadata = { title: "Raporlar" };
export default function Page() { return <><PageHead title="Raporlar" /><div className="kart"><Empty icon={<BarChart3 />} title="Bu bölüm hazırlanıyor" action={<Link href="/panel/sinavlar" className={btn("ikincil")}>Sınavlarıma git</Link>}>Soru, konu ve kazanım bazlı başarı raporları sınav sonuçları toplanmaya başladığında açılacak. Raporlar PDF ve Excel olarak indirilebilecek.</Empty></div></>; }
