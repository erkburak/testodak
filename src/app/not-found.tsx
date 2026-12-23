import Link from "next/link";
import { Brand } from "@/components/marka";
import { btn } from "@/components/btn";
import { Empty } from "@/components/ui";
export const metadata = { title: "Sayfa bulunamadı" };
export default function NotFound() { return <main className="mx-auto max-w-xl px-5 py-10"><Brand /><Empty title="Bu sayfa bulunamadı" action={<><Link href="/panel" className={btn()}>Panele git</Link><Link href="/" className={btn("ikincil")}>Ana sayfa</Link></>}>Bağlantı değişmiş ya da içerik silinmiş olabilir.</Empty></main>; }
