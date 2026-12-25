"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { btn } from "./btn";
import { Brand } from "./marka";
const dinle = (f: () => void) => { addEventListener("focus", f); addEventListener("pageshow", f); return () => { removeEventListener("focus", f); removeEventListener("pageshow", f); }; };
/** Tanıtım sayfaları herkese aynı önbellekten gelir; oturum yalnızca tarayıcıdaki çerezin varlığından anlaşılır. Yetki denetimi panelde yapılır. */
export const useOturum = () => useSyncExternalStore(dinle, () => /(?:^|;\s*)sb-[^=;]+-auth-token(?:\.0)?=[^;]/.test(document.cookie), () => false);
/** Oturum açıkken kayıt çağrısının yerine paneli açar. */
export function HesapDugme({ children, href = "/kayit", v = "ana", s, panel = "Panelime git", ok, className = "" }: { children: ReactNode; href?: string; v?: Parameters<typeof btn>[0]; s?: Parameters<typeof btn>[1]; panel?: string; ok?: ReactNode; className?: string }) { const acik = useOturum(); return <Link href={acik ? "/panel" : href} className={`${btn(v, s)} ${className}`}>{acik ? panel : children}{ok}</Link>; }
/** Sayfa altındaki hesap bağlantıları */
export function AltHesap({ className }: { className: string }) { const acik = useOturum(); return (acik ? [["Panelim", "/panel"]] : [["Ücretsiz hesap aç", "/kayit"], ["Giriş yap", "/giris"]]).map(([a, h]) => <li key={h}><Link href={h} className={className}>{a}</Link></li>); }
/** Ana sayfadayken logo yalnızca en üste çıkarır; sayfa yeniden açılmaz, yerinden oynamaz. */
export function AnaLogo() { const p = usePathname(); return <span className="contents" onClickCapture={(e) => { if (p !== "/" || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); if (location.hash) history.replaceState(history.state, "", "/"); scrollTo({ top: 0 }); }}><Brand /></span>; }
