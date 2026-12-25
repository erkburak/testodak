"use client";
import clsx from "clsx";
import { MoveVertical } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BOSLUK_ENCOK, BOSLUKLAR } from "@/lib/sinav";
import { Button, Dialog, Field } from "./ui";
export const hareketAz = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Hedef değişince eski sayıdan yenisine hızla sayar: 25, 26, 27 … 30. Ölçü ve boşluk aynı değerden beslendiği için birlikte açılır. */
export function useSay(hedef: number) {
  const [v, setV] = useState(hedef), su = useRef(hedef);
  useEffect(() => { const a = su.current, fark = hedef - a; if (!fark) return; if (hareketAz()) { su.current = hedef; setV(hedef); return; } const sure = Math.min(750, 220 + Math.abs(fark) * 45); let t0 = 0, raf = 0;
    const adim = (t: number) => { t0 ||= t; const p = Math.min(1, (t - t0) / sure); su.current = p === 1 ? hedef : a + fark * (1 - (1 - p) ** 2); setV(su.current); if (p < 1) raf = requestAnimationFrame(adim); }; raf = requestAnimationFrame(adim); return () => cancelAnimationFrame(raf); }, [hedef]);
  return v;
}
/** İki soru arasındaki ölçü çizgisi. Dokununca boşluk penceresi açılır. */
export function BoslukSerit({ mm, ozel, n, onClick }: { mm: number; ozel: boolean; n: number; onClick: () => void }) {
  const v = useSay(mm);
  return <button type="button" onClick={onClick} style={{ height: Math.min(200, Math.max(30, v * 2)) }} title="Boşluğu ayarla" aria-label={`${n}. sorunun altındaki boşluk ${mm} milimetre. Değiştir`} className={clsx("group relative flex w-full items-center justify-center overflow-hidden", ozel ? "text-rose" : "text-faint hover:text-pine")}>
    <span aria-hidden className="absolute inset-y-1 left-1/2 border-l border-dashed border-current opacity-60" /><span aria-hidden className="absolute top-1 left-1/2 w-4 -translate-x-1/2 border-t border-current opacity-60" /><span aria-hidden className="absolute bottom-1 left-1/2 w-4 -translate-x-1/2 border-t border-current opacity-60" />
    <span className={clsx("relative rounded-md border bg-white px-2 text-[13px] leading-5 font-medium tabular-nums", ozel ? "border-rose" : "border-line2 group-hover:border-pine")}>{Math.round(v)} mm</span></button>;
}
export function BoslukDugme({ mm, onClick }: { mm: number; onClick: () => void }) { const v = useSay(mm); return <Button v="ikincil" s="s" onClick={onClick}><MoveVertical className="size-4" />Boşluk: <span className="tabular-nums">{Math.round(v)} mm</span></Button>; }
const Cizgi = ({ w }: { w: string }) => <span className="block h-2 rounded-full bg-ink/15" style={{ width: w }} />;
function Ornek({ n }: { n: number }) { return <div className="flex gap-2"><strong className="text-sm leading-4">{n}.</strong><div className="flex-1 space-y-1.5 pt-1"><Cizgi w="100%" /><Cizgi w="82%" /><div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-1.5">{["A", "B", "C", "D"].map((l) => <span key={l} className="flex items-center gap-1.5 text-xs leading-3 font-semibold">{l})<span className="h-1.5 flex-1 rounded-full bg-ink/10" /></span>)}</div></div></div>; }
/** soru verilirse yalnızca o sorunun altı, verilmezse bütün sorular ayarlanır. */
export function BoslukPenceresi({ mm, soru, ozel, onSec, onToplu, onClose }: { mm: number; soru?: number; ozel?: boolean; onSec: (mm: number) => void; onToplu?: () => void; onClose: () => void }) {
  const [sec, setSec] = useState(mm), [yazi, setYazi] = useState<string | null>(BOSLUKLAR.includes(mm) ? null : String(mm)), n = Number(yazi), gecerli = yazi === null || (Number.isInteger(n) && n >= 1 && n <= BOSLUK_ENCOK), v = useSay(sec), tamam = () => { if (gecerli) onSec(sec); };
  return <Dialog open onClose={onClose} title={soru ? `${soru}. sorunun altındaki boşluk` : "Boşluk miktarını ayarlayın"} footer={<>{soru && ozel && onToplu && <Button v="sade" className="mr-auto" onClick={onToplu}>Toplu ayara dön</Button>}<Button v="ikincil" onClick={onClose}>İptal</Button><Button disabled={!gecerli} onClick={tamam}>Tamam</Button></>}>
    <div className="mb-4 flex gap-3"><Field label="Boşluk" className="flex-1"><select className="alan" value={yazi === null ? sec : "ozel"} onChange={(e) => { if (e.target.value === "ozel") setYazi(String(sec)); else { setYazi(null); setSec(+e.target.value); } }}>{BOSLUKLAR.map((n) => <option key={n} value={n}>{n} milimetre</option>)}<option value="ozel">Özel boyut gir</option></select></Field>{yazi !== null && <Field label="Özel boyut (mm)" className="w-36"><input autoFocus inputMode="numeric" className="alan" value={yazi} aria-invalid={!gecerli} onFocus={(e) => e.currentTarget.select()} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); tamam(); } }} onChange={(e) => { const t = e.target.value.replace(/\D/g, "").slice(0, 3), k = +t; setYazi(t); if (k >= 1 && k <= BOSLUK_ENCOK) setSec(k); }} /></Field>}</div>
    {gecerli ? <p className="mb-3 text-sm text-soft">{soru ? "Yalnızca bu soruya uygulanır." : "Bütün sorulara uygulanır; tek tek verdiğiniz boşluklar da buna döner."}</p> : <p role="alert" className="mb-3 text-sm text-rose">1 ile {BOSLUK_ENCOK} mm arasında bir sayı yazın.</p>}
    <div className="overflow-hidden rounded-xl border border-line bg-white p-4" aria-hidden><Ornek n={soru ?? 1} />
      <div className="relative my-1" style={{ height: `${v}mm` }}><span className="absolute inset-y-0 left-1/2 border-l-2 border-dashed border-rose" /><span className="absolute top-0 left-1/2 w-6 -translate-x-1/2 border-t-2 border-rose" /><span className="absolute bottom-0 left-1/2 w-6 -translate-x-1/2 border-t-2 border-rose" /><span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-md border-2 border-rose bg-white px-2.5 py-0.5 font-semibold text-rose tabular-nums">{Math.round(v)} mm</span></div><Ornek n={(soru ?? 1) + 1} /></div>
    <p className="mt-3 text-sm text-soft">Kâğıtta tam bu ölçüde çıkması için PDF’i %100 ölçekte (gerçek boyut) yazdırın.</p></Dialog>;
}
