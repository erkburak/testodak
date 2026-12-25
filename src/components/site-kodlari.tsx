"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { sayfada, yonetimde, type Script, type Yer } from "@/lib/site-kodlari";
import { Button } from "./ui";
const K = "testodak-cerez", OLAY = "testodak-cerez";
type Karar = "kabul" | "ret" | "yok";
interface Kod { id: string; yer: Yer; izin: boolean; scripts: Script[] }
const oku = (): Karar => { try { const v = localStorage.getItem(K); return v === "kabul" || v === "ret" ? v : "yok"; } catch { return "ret"; } };
const yaz = (v: Karar) => { try { localStorage.setItem(K, v); } catch {} dispatchEvent(new Event(OLAY)); };
const dinle = (f: () => void) => { addEventListener(OLAY, f); addEventListener("storage", f); return () => { removeEventListener(OLAY, f); removeEventListener("storage", f); }; };
/** Bu belgede çalışmış kodlar ve belgenin yönetimde açılıp açılmadığı; tam sayfa yüklenince sıfırlanır. */
const calisan = new Map<string, Kod>(); let ilkYonetim: boolean | null = null;
const ekle = (kod: string, attrs: Record<string, string> = {}) => { const s = document.createElement("script"); if (attrs.src && !("async" in attrs)) s.async = false; for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v); if (kod) s.text = kod; document.head.appendChild(s); };
function calistir(k: Kod) {
  if (calisan.has(k.id)) return; calisan.set(k.id, k);
  if (k.izin) ekle("window.dataLayer=window.dataLayer||[];(function(){dataLayer.push(arguments)})('consent','default',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'});");
  // Sohbet balonu, sınavın altındaki "Sınavı bitir" düğmesinin üstüne binmesin.
  if (k.scripts.some((s) => (s.attrs.src ?? s.kod).includes("embed.tawk.to"))) ekle("window.Tawk_API=window.Tawk_API||{};Tawk_API.customStyle=Tawk_API.customStyle||{visibility:{desktop:{position:'br',xOffset:20,yOffset:80},mobile:{position:'br',xOffset:12,yOffset:80}}};");
  for (const s of k.scripts) ekle(s.kod, s.attrs);
}
/** Gidilen sayfada çalışmaması gereken bir kod yüklüyse ya da yönetime girilip çıkılıyorsa sayfa baştan yüklenmeli. */
const bastan = (p: string) => (ilkYonetim !== null && ilkYonetim !== yonetimde(p)) || [...calisan.values()].some((k) => !sayfada(k.yer, p));
function cerezSil() { const h = location.hostname.split("."); for (const c of document.cookie.split(";")) { const n = c.split("=")[0].trim(); if (!/^_(ga|gid|gat|gcl|gac|fbp|fbc|clck|clsk|hj|ym)/.test(n)) continue; document.cookie = `${n}=;path=/;max-age=0`; for (let i = 0; i < h.length - 1; i++) document.cookie = `${n}=;path=/;domain=.${h.slice(i).join(".")};max-age=0`; } }
/** Yönetimden eklenen kodları seçilen sayfalarda çalıştırır; izin isteyenler yalnızca kabul edilince yüklenir. */
export function SiteKodlari({ kodlar }: { kodlar: Kod[] }) {
  const p = usePathname(), karar = useSyncExternalStore<Karar | "bekle">(dinle, oku, () => "bekle"), [ac, setAc] = useState(false), izinli = kodlar.some((k) => k.izin && k.scripts.length && sayfada(k.yer, p));
  useEffect(() => { const f = () => setAc(true); addEventListener("cerez-ac", f); return () => removeEventListener("cerez-ac", f); }, []);
  useEffect(() => { ilkYonetim ??= yonetimde(p); if (!kodlar.length) return; if (bastan(p)) return location.reload(); for (const k of kodlar) if (k.scripts.length && sayfada(k.yer, p) && (!k.izin || karar === "kabul")) calistir(k); }, [p, karar, kodlar]);
  useEffect(() => { if (!kodlar.length) return; const f = (e: MouseEvent) => { if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; const a = (e.target as Element | null)?.closest?.("a"); if (!a || a.target || a.hasAttribute("download") || a.origin !== location.origin || !bastan(a.pathname)) return; e.preventDefault(); e.stopPropagation(); location.assign(a.href); }; document.addEventListener("click", f, true); return () => document.removeEventListener("click", f, true); }, [kodlar]);
  if (!izinli || karar === "bekle" || (karar !== "yok" && !ac)) return null;
  const sec = (v: Karar) => { setAc(false); yaz(v); if (v === "ret" && [...calisan.values()].some((k) => k.izin)) { cerezSil(); location.reload(); } };
  return <section aria-label="Çerez tercihi" className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-xl rounded-2xl border border-line bg-white p-4 shadow-pop sm:p-5"><p className="text-[15px] text-soft">İzin verirseniz reklamlarımızın ve sitemizin işe yarayıp yaramadığını ölçmek için çerez kullanırız. Reddederseniz site aynı şekilde çalışır. <Link href="/gizlilik-politikasi#cerezler" className="text-pine underline underline-offset-2">Ayrıntılar</Link></p><div className="mt-3 grid grid-cols-2 gap-2"><Button v="ikincil" onClick={() => sec("ret")}>Reddet</Button><Button v="ikincil" onClick={() => sec("kabul")}>Kabul et</Button></div></section>;
}
export const CerezTercihi = ({ className }: { className?: string }) => <button type="button" className={className} onClick={() => dispatchEvent(new Event("cerez-ac"))}>Çerez tercihi</button>;
