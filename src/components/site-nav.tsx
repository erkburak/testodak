"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { btn } from "./btn";
import { AnaLogo, HesapDugme, useOturum } from "./oturum";
import { IconButton } from "./ui";
const L = [["PDF’den test", "/pdf-test-hazirlama"], ["Online test", "/online-test-hazirlama"], ["Yapay zekâ", "/#yapay-zeka"], ["Sınav", "/#sinav"], ["Okul öncesi", "/okul-oncesi"], ["Fiyatlar", "/#fiyatlar"], ["Sorular", "/#sorular"]];
export function SiteNav() {
  const [o, setO] = useState(false), acik = useOturum();
  return <header className="sticky top-0 z-40 border-b border-line bg-paper/92 backdrop-blur"><div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5 sm:px-8"><AnaLogo /><nav aria-label="Ana menü" className="ml-auto hidden gap-6 xl:flex">{L.map(([t, h]) => <Link key={h} href={h} className="text-[15px] whitespace-nowrap text-soft hover:text-ink">{t}</Link>)}</nav><div className="ml-auto flex items-center gap-2 xl:ml-2"><Link href="/sinav" className={`${btn("sade")} max-sm:!hidden`}>Sınava katıl</Link>{!acik && <Link href="/giris" className={`${btn("sade")} max-sm:!hidden`}>Giriş yap</Link>}<HesapDugme panel="Panelim">Ücretsiz başla</HesapDugme><IconButton label={o ? "Menüyü kapat" : "Menüyü aç"} aria-expanded={o} className="xl:!hidden" onClick={() => setO(!o)}>{o ? <X /> : <Menu />}</IconButton></div></div>
    {o && <nav aria-label="Mobil menü" className="animate-in border-t border-line bg-paper px-5 py-3 xl:hidden">{[...L, ["Sınava katıl", "/sinav"], acik ? ["Panelim", "/panel"] : ["Giriş yap", "/giris"]].map(([t, h]) => <Link key={h} href={h} onClick={() => setO(false)} className="block py-3 text-lg">{t}</Link>)}</nav>}</header>;
}
