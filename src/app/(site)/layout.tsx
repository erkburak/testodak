import Link from "next/link";
import { AltHesap, AnaLogo } from "@/components/oturum";
import { CerezTercihi } from "@/components/site-kodlari";
import { SiteNav } from "@/components/site-nav";
import { ILETISIM } from "@/components/yasal";
import { Overlays } from "@/components/ui";
import { siteKodlari } from "@/lib/site-kodlari-oku";
export const revalidate = 600;
const F: [string, [string, string][]][] = [["Ürün", [["Öğretmenler için", "/#ogretmenler"], ["PDF test hazırlama", "/pdf-test-hazirlama"], ["AI ile soru yazma", "/#yapay-zeka"], ["Sınav ve kitapçık", "/#sinav"], ["Online test hazırlama", "/online-test-hazirlama"], ["Okul öncesi öğretmenleri", "/okul-oncesi"], ["Fiyatlar", "/#fiyatlar"]]], ["Başlayın", [["Sık sorulanlar", "/#sorular"]]], ["Yasal", [["Gizlilik politikası", "/gizlilik-politikasi"], ["Kullanım koşulları", "/kullanim-kosullari"], ["KVKK aydınlatma metni", "/kvkk-aydinlatma-metni"], ["İletişim", `mailto:${ILETISIM.eposta}`]]]];
export default async function Layout({ children }: { children: React.ReactNode }) {
  const izinli = (await siteKodlari()).some((k) => k.izin && k.scripts.length);
  return <><a href="#icerik" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:p-3">İçeriğe geç</a><SiteNav /><main id="icerik">{children}</main>
    <footer className="bg-ink text-white"><div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.6fr_1fr_1fr_1fr]"><div><div className="[&_a]:text-white"><AnaLogo /></div><p className="mt-3 max-w-xs text-white/70">Öğretmenler için PDF’den ve online test hazırlama programı.</p></div>{F.map(([t, l]) => <nav key={t} aria-label={t}><h2 className="text-base font-semibold">{t}</h2><ul className="mt-3 space-y-2">{t === "Başlayın" && <AltHesap className="text-white/70 hover:text-white" />}{l.map(([a, h]) => <li key={h}><Link href={h} className="text-white/70 hover:text-white">{a}</Link></li>)}{t === "Yasal" && izinli && <li><CerezTercihi className="cursor-pointer text-white/70 hover:text-white" /></li>}</ul></nav>)}</div><p className="mx-auto max-w-6xl border-t border-white/15 px-5 py-5 text-sm text-white/60 sm:px-8">© {new Date().getFullYear()} Testodak</p></footer><Overlays /></>;
}
