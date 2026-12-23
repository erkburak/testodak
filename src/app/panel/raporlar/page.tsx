import { BarChart3 } from "lucide-react";
import Link from "next/link";
import { btn } from "@/components/btn";
import { Badge, Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { yuzde } from "@/lib/rapor/hesap";
import { listReports } from "@/lib/rapor/veri";
import { ISTANBUL } from "@/lib/soru";
export const metadata = { title: "Raporlar" };
export default async function Page() {
  const u = await requireUser(), l = await listReports(u.id);
  return <><PageHead title="Raporlar" action={l.length > 0 && <Link href="/panel/ogrenciler" className={btn("ikincil")}>Öğrenciye göre bak</Link>}>Aynı sınavın online ve optik sonuçları tek raporda birleşir.</PageHead><div className="kart">{l.length ? <ul className="divide-y divide-line p-2">{l.map((r) => <li key={r.key}><Link href={`/panel/raporlar/${r.key}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-3 py-3 hover:bg-paper"><span className="min-w-0 flex-1 basis-56"><span className="block truncate font-medium">{r.title}</span><span className="text-sm text-faint">{ISTANBUL(r.at, { day: "numeric", month: "long", year: "numeric" })}, {r.n} sonuç, {[r.online && "online", r.optik && "optik"].filter(Boolean).join(" ve ")}</span></span>{r.waiting > 0 && <Badge t="uyari">{r.waiting} sonuç puanlanacak</Badge>}<strong className="w-16 text-right font-head text-xl tabular-nums">{yuzde(r.avg === null ? null : Math.round(r.avg))}</strong></Link></li>)}</ul> : <Empty icon={<BarChart3 />} title="Henüz sonuç yok" action={<><Link href="/panel/online-sinavlar" className={btn()}>Online sınav aç</Link><Link href="/panel/optik-okuyucu" className={btn("ikincil")}>Optik kâğıt okut</Link></>}>Bir sınavı online uyguladığınızda ya da optik kâğıtlarını okuttuğunuzda raporu burada görünür.</Empty>}</div></>;
}
