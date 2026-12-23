import { PageHead } from "@/components/ui";
import { NewExam } from "./form";
export const metadata = { title: "Sınav Oluştur" };
export default function Page() { return <><PageHead title="Sınav oluştur">Adını verin, sonraki adımda bankanızdan soru seçin.</PageHead><NewExam /></>; }
