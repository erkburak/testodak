"use client";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { headSayfasi, type HeadScript } from "@/lib/head-kodu";
import { Button } from "./ui";
const K = "testodak-cerez", OLAY = "testodak-cerez";
type Karar = "kabul" | "ret" | "yok";
const oku = (): Karar => { try { const v = localStorage.getItem(K); return v === "kabul" || v === "ret" ? v : "yok"; } catch { return "ret"; } };
const yaz = (v: Karar) => { try { localStorage.setItem(K, v); } catch {} dispatchEvent(new Event(OLAY)); };
const dinle = (f: () => void) => { addEventListener(OLAY, f); addEventListener("storage", f); return () => { removeEventListener(OLAY, f); removeEventListener("storage", f); }; };
type W = Window & { __headKodu?: boolean; dataLayer?: unknown[] };
function calistir(l: HeadScript[]) {
  const w = window as W; if (w.__headKodu) return; w.__headKodu = true;
  const ekle = (kod: string, attrs: Record<string, string> = {}) => { const s = document.createElement("script"); if (attrs.src && !("async" in attrs)) s.async = false; for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v); if (kod) s.text = kod; document.head.appendChild(s); };
  ekle("window.dataLayer=window.dataLayer||[];(function(){dataLayer.push(arguments)})('consent','default',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'});");
  for (const s of l) ekle(s.kod, s.attrs);
}
function cerezSil() { const h = location.hostname.split("."); for (const c of document.cookie.split(";")) { const n = c.split("=")[0].trim(); if (!/^_(ga|gid|gat|gcl|gac)/.test(n)) continue; document.cookie = `${n}=;path=/;max-age=0`; for (let i = 0; i < h.length - 1; i++) document.cookie = `${n}=;path=/;domain=.${h.slice(i).join(".")};max-age=0`; } }
/** Yönetimden girilen kodu yalnızca izin verilince ve yalnızca tanıtım sayfalarında çalıştırır; panele ya da sınava geçilince sayfa baştan yüklenir, kod orada kalmaz. */
export function HeadKodu({ scripts }: { scripts: HeadScript[] }) {
  const karar = useSyncExternalStore<Karar | "bekle">(dinle, oku, () => "bekle"), [ac, setAc] = useState(false);
  useEffect(() => { const f = () => setAc(true); addEventListener("cerez-ac", f); return () => removeEventListener("cerez-ac", f); }, []);
  useEffect(() => { if (karar === "kabul" && scripts.length) calistir(scripts); }, [karar, scripts]);
  useEffect(() => {
    const yuklu = () => (window as W).__headKodu, f = (e: MouseEvent) => { if (!yuklu() || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; const a = (e.target as Element | null)?.closest?.("a"); if (!a || a.target || a.origin !== location.origin || headSayfasi(a.pathname)) return; e.preventDefault(); e.stopPropagation(); location.assign(a.href); };
    document.addEventListener("click", f, true); return () => { document.removeEventListener("click", f, true); setTimeout(() => { if (yuklu() && !headSayfasi(location.pathname)) location.reload(); }); };
  }, []);
  if (!scripts.length || karar === "bekle" || (karar !== "yok" && !ac)) return null;
  const sec = (v: Karar) => { setAc(false); yaz(v); if (v === "ret" && (window as W).__headKodu) { cerezSil(); location.reload(); } };
  return <section aria-label="Çerez tercihi" className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-xl rounded-2xl border border-line bg-white p-4 shadow-pop sm:p-5"><p className="text-[15px] text-soft">İzin verirseniz reklamlarımızın işe yarayıp yaramadığını ölçmek için Google çerezlerini kullanırız. Reddederseniz site aynı şekilde çalışır. <Link href="/gizlilik-politikasi#cerezler" className="text-pine underline underline-offset-2">Ayrıntılar</Link></p><div className="mt-3 grid grid-cols-2 gap-2"><Button v="ikincil" onClick={() => sec("ret")}>Reddet</Button><Button v="ikincil" onClick={() => sec("kabul")}>Kabul et</Button></div></section>;
}
export const CerezTercihi = ({ className }: { className?: string }) => <button type="button" className={className} onClick={() => dispatchEvent(new Event("cerez-ac"))}>Çerez tercihi</button>;
