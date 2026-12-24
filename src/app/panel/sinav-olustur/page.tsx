import Link from "next/link";
import { PageHead } from "@/components/ui";
import { NewExam } from "./form";
export const metadata = { title: "Sınav Oluştur" };
export default function Page() { return <><PageHead title="Sınav oluştur">Adını verin, sonraki adımda bankanızdan soru seçin. Soruları PDF ya da fotoğraftan alacaksanız <Link href="/panel/soru-kirp" className="font-medium text-pine underline">Sınav Kağıdı Hazırla</Link> sayfasını kullanın.</PageHead><NewExam /></>; }
