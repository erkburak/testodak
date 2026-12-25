import Link from "next/link";
import { AltHesap, AnaLogo } from "@/components/oturum";
import { CerezTercihi, HeadKodu } from "@/components/head-kodu";
import { SiteNav } from "@/components/site-nav";
import { ILETISIM } from "@/components/yasal";
import { Overlays } from "@/components/ui";
import { headKodu } from "@/lib/head-oku";
export const revalidate = 600;
const F: [string, [string, string][]][] = [["Ürün", [["Öğretmenler için", "/#ogretmenler"], ["PDF’ten soru ayırma", "/#pdf"], ["AI ile soru yazma", "/#yapay-zeka"], ["Sınav ve kitapçık", "/#sinav"], ["Okul öncesi öğretmenleri", "/okul-oncesi"], ["Fiyatlar", "/#fiyatlar"]]], ["Başlayın", [["Sık sorulanlar", "/#sorular"]]], ["Yasal", [["Gizlilik politikası", "/gizlilik-politikasi"], ["Kullanım koşulları", "/kullanim-kosullari"], ["KVKK aydınlatma metni", "/kvkk-aydinlatma-metni"], ["İletişim", `mailto:${ILETISIM.eposta}`]]]];
export default async function Layout({ children }: { children: React.ReactNode }) {
  const { scripts, metalar } = await headKodu();
  return <>{metalar.map((m, i) => <meta key={i} {...m} />)}<a href="#icerik" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:p-3">İçeriğe geç</a><SiteNav /><main id="icerik">{children}</main>
    <footer className="bg-ink text-white"><div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.6fr_1fr_1fr_1fr]"><div><div className="[&_a]:text-white"><AnaLogo /></div><p className="mt-3 max-w-xs text-white/70">Türkiye’deki öğretmenler için soru ayırma ve sınav hazırlama platformu.</p></div>{F.map(([t, l]) => <nav key={t} aria-label={t}><h2 className="text-base font-semibold">{t}</h2><ul className="mt-3 space-y-2">{t === "Başlayın" && <AltHesap className="text-white/70 hover:text-white" />}{l.map(([a, h]) => <li key={h}><Link href={h} className="text-white/70 hover:text-white">{a}</Link></li>)}{t === "Yasal" && scripts.length > 0 && <li><CerezTercihi className="cursor-pointer text-white/70 hover:text-white" /></li>}</ul></nav>)}</div><p className="mx-auto max-w-6xl border-t border-white/15 px-5 py-5 text-sm text-white/60 sm:px-8">© {new Date().getFullYear()} Testodak</p></footer><Overlays /><HeadKodu scripts={scripts} /></>;
}
