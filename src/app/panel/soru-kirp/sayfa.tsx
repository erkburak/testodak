"use client";
import clsx from "clsx";
import { Plus, X } from "lucide-react";
import { memo, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent as PE, type RefObject } from "react";
import { hareketAz } from "@/components/bosluk";
import { baskiHazirla, ciz, ekranKoy, ekranOku, type Belge } from "@/lib/kirp/belge";
import { onizleme, onizlemeDinle, onizlemeKoy } from "@/lib/kirp/onizleme";
import { durunca, sirala } from "@/lib/kirp/sira";
import type { Box } from "@/lib/pdf/types";
export interface Isaret { id: string; n: number; box: Box }
export interface AdayKutu { id: string; n: number; box: Box; emin: boolean }
/** Kırpılmakta olan seçim. ilk: öğretmenin çizdiği kutu; gerçek sınır bulunduysa box odur. */
export interface Bekleyen { doc: string; page: number; box: Box; ilk?: Box; k: number }
interface P { /** Etiketlerde geçen ad: "soru" ya da "parça" */ parca?: boolean; adaylar: AdayKutu[]; onAday: (id: string) => void; belge: Belge; no: number; width: number; marks: Isaret[]; touch: boolean; busy: Bekleyen[]; root: RefObject<HTMLDivElement | null>; onSelect: (b: Belge, no: number, box: Box) => void; onPick: (id: string) => void; onRemove: (id: string) => void }
/** Yeni kırpılan sorunun ilk çizilen kutusu; işaret bu kutudan gerçek sınırına küçülerek yerleşir. */
export const ilkKutu = new Map<string, Box>();
export const kutuAdi = (id: string, b: Box) => `${id}:${b.x}:${b.y}`;
/** Çizilen kutudan sorunun gerçek sınırına küçülme */
const kucul = (e: HTMLElement, S: (b: Box) => Stil, ilk: Box, son: Box) => { if (hareketAz()) return; const px = (b: Box) => Object.fromEntries(Object.entries(S(b)).map(([k, v]) => [k, `${v}px`])); e.animate([{ ...px(ilk), backgroundColor: "rgb(207 63 89 / 0.14)", boxShadow: "0 0 0 2px #cf3f59" }, { ...px(son), backgroundColor: "rgb(14 102 85 / 0.16)", boxShadow: "0 0 0 2px #0e6655", offset: 0.8 }, { ...px(son) }], { duration: 360, easing: "cubic-bezier(0.3, 0.8, 0.3, 1)" }); };
type Stil = { left: number; top: number; width: number; height: number };
function Isaretli({ m, S, parca, onPick, onRemove }: { parca?: boolean; m: Isaret; S: (b: Box) => Stil; onPick: (id: string) => void; onRemove: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const ad = kutuAdi(m.id, m.box), ilk = ilkKutu.get(ad); ilkKutu.delete(ad); if (ilk) kucul(ref.current!, S, ilk, m.box); }, []);
  return <div ref={ref} style={S(m.box)} className="absolute rounded-sm bg-pine/[0.07] ring-2 ring-pine"><button type="button" onClick={() => onPick(m.id)} className="absolute -top-0.5 -left-0.5 min-w-7 -translate-x-1/2 -translate-y-1/2 rounded-md bg-pine px-1.5 py-0.5 text-sm font-semibold text-white tabular-nums" aria-label={`${m.n}. ${parca ? "parçayı" : "soruyu"} göster`}>{m.n}</button><button type="button" onClick={() => onRemove(m.id)} aria-label={`${m.n}. ${parca ? "parçanın" : "sorunun"} işaretini kaldır`} className="absolute top-0 right-0 grid size-7 translate-x-1/3 -translate-y-1/3 place-items-center rounded-full border border-line2 bg-white text-rose hover:bg-blush"><X className="size-4" /></button></div>;
}
function BekleyenKutu({ q, S }: { q: Bekleyen; S: (b: Box) => Stil }) {
  const ref = useRef<HTMLDivElement>(null); useLayoutEffect(() => { if (q.ilk) kucul(ref.current!, S, q.ilk, q.box); }, []);
  return <div ref={ref} data-oturdu={q.ilk && 1} style={S(q.box)} className={clsx("pointer-events-none absolute rounded-sm ring-2", q.ilk ? "bg-pine/[0.07] ring-pine" : "animate-pulse bg-rose/10 ring-rose")} />;
}
/** Yalnızca ekrana yaklaşan sayfa çizilir; uzaklaşınca belleği bırakılır. Uzun PDF'in anında açılmasını bu sağlar. */
export const Sayfa = memo(function Sayfa({ parca, adaylar, onAday, belge, no, width, marks, touch, busy, root, onSelect, onPick, onRemove }: P) {
  const { w, h } = belge.pages[no - 1], k = width / w, wrap = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), [near, setNear] = useState(false), [ready, setReady] = useState(false), [kucuk, setKucuk] = useState<string | undefined>(undefined), [draft, setDraft] = useState<Box | null>(null), drag = useRef<{ x: number; y: number; cx: number; cy: number; id: number; raf: number } | null>(null), bas = useRef({ x: 0, y: 0 });
  useEffect(() => { const o = new IntersectionObserver((e) => setNear(e[e.length - 1].isIntersecting), { root: root.current, rootMargin: "900px 0px" }); o.observe(wrap.current!); return () => o.disconnect(); }, [root]);
  useEffect(() => { const f = () => setKucuk(onizleme(belge, no)); f(); return onizlemeDinle(belge, no, f); }, [belge, no]);
  // Kısa bekleme: kaydırırken üstünden geçilen sayfalar hiç başlatılmaz.
  useEffect(() => { const c = cv.current!; if (!near) { ekranKoy(belge, no, null); c.width = c.height = 0; setReady(false); return; } let on = true, r: ReturnType<typeof ciz> | null = null, birak = () => {};
    const uzaklik = () => { const a = wrap.current?.getBoundingClientRect(), v = root.current?.getBoundingClientRect(); return a && v ? Math.max(0, a.top - v.bottom, v.top - a.bottom) * 10 + Math.abs(a.top + a.height / 2 - v.top - v.height / 2) : Infinity; };
    const t = setTimeout(() => { birak = sirala(uzaklik, async () => { if (!on) return; r = ciz(belge, no, { x: 0, y: 0, w, h }, k * Math.min(2, devicePixelRatio || 1)); await r.done; if (!on) return; onizlemeKoy(belge, no, r.canvas); c.width = r.canvas.width; c.height = r.canvas.height; c.getContext("2d")!.drawImage(r.canvas, 0, 0); r.canvas.width = 0; ekranKoy(belge, no, c); setReady(true); }); }, 70);
    return () => { on = false; clearTimeout(t); birak(); r?.cancel(); }; }, [near, belge, no, w, h, k, root]);
  // Uzaklaşan sayfanın çözülmüş görselleri bellekten bırakılır.
  useEffect(() => { if (!near || !belge.pdf) return; const pdf = belge.pdf; return () => { setTimeout(() => void pdf.getPage(no).then((p) => p.cleanup(), () => {}), 300); }; }, [near, belge, no]);
  // Fare sayfanın üstündeyken sınır haritası ve baskı kalitesindeki hâli hazırlanır; seçim bırakıldığı anda ikisi de hazırdır.
  const [ustte, setUstte] = useState(false); useEffect(() => { if (!ustte || !ready) return; let on = true; const t = setTimeout(() => void durunca().then(() => { if (!on) return; ekranOku(belge, no); baskiHazirla(belge, no); }), 100); return () => { on = false; clearTimeout(t); }; }, [ustte, ready, belge, no, k]);
  const at = (cx: number, cy: number) => { const r = wrap.current!.getBoundingClientRect(); return { x: Math.max(0, Math.min(w, (cx - r.left) / k)), y: Math.max(0, Math.min(h, (cy - r.top) / k)) }; };
  const rect = () => { const d = drag.current!, p = at(d.cx, d.cy); return { x: Math.min(d.x, p.x), y: Math.min(d.y, p.y), w: Math.abs(p.x - d.x), h: Math.abs(p.y - d.y) }; };
  const stop = () => { const d = drag.current; if (d) cancelAnimationFrame(d.raf); drag.current = null; setDraft(null); };
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === "Escape") stop(); }; addEventListener("keydown", f); return () => { removeEventListener("keydown", f); if (drag.current) cancelAnimationFrame(drag.current.raf); }; }, []);
  // Sürüklemeden dokunmak, altındaki bulunmuş soruyu kâğıda ekler.
  const tap = (e: MouseEvent) => { if (!adaylar.length || (e.target as Element).closest("button") || Math.hypot(e.clientX - bas.current.x, e.clientY - bas.current.y) > 8) return; const p = at(e.clientX, e.clientY), a = adaylar.find(({ box: q }) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h); if (a) onAday(a.id); };
  const down = (e: PE) => { bas.current = { x: e.clientX, y: e.clientY }; if (e.button || drag.current || (e.target as Element).closest("button") || (e.pointerType === "touch" && !touch)) return; e.preventDefault(); wrap.current!.setPointerCapture(e.pointerId); const p = at(e.clientX, e.clientY); drag.current = { ...p, cx: e.clientX, cy: e.clientY, id: e.pointerId, raf: 0 };
    // Kenara gelince sayfa kendiliğinden kayar; ekrana sığmayan soru tek seferde seçilir.
    const loop = () => { const d = drag.current, r = root.current; if (!d || !r) return; const b = r.getBoundingClientRect(), v = d.cy > b.bottom - 36 ? Math.min(18, (d.cy - b.bottom + 36) / 2) : d.cy < b.top + 36 ? -Math.min(18, (b.top + 36 - d.cy) / 2) : 0; if (v) { r.scrollTop += v; setDraft(rect()); } d.raf = requestAnimationFrame(loop); }; drag.current.raf = requestAnimationFrame(loop); };
  const move = (e: PE) => { const d = drag.current; if (!d || d.id !== e.pointerId) return; d.cx = e.clientX; d.cy = e.clientY; setDraft(rect()); };
  const up = (e: PE) => { const d = drag.current; if (!d || d.id !== e.pointerId) return; d.cx = e.clientX; d.cy = e.clientY; const r = rect(); stop(); if (r.w > 12 && r.h > 8) onSelect(belge, no, r); };
  const S = (b: Box) => ({ left: b.x * k, top: b.y * k, width: b.w * k, height: b.h * k });
  return <div ref={wrap} data-sayfa={`${belge.id}-${no}`} data-hazir={ready ? 1 : 0} onClick={tap} onPointerEnter={() => setUstte(true)} onPointerLeave={() => setUstte(false)} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={stop} style={{ width, height: h * k, touchAction: touch ? "none" : "pan-x pan-y" }} className="relative mx-auto cursor-crosshair bg-white shadow-card select-none">
    <canvas ref={cv} aria-label={`${belge.name}, ${no}. sayfa`} role="img" className="relative block size-full" />{!ready && (kucuk ? <img data-onizleme src={kucuk} alt="" draggable={false} className="pointer-events-none absolute inset-0 size-full" /> : <div aria-hidden className="absolute inset-0 grid place-items-center bg-ink/[0.03] font-head text-5xl font-semibold text-ink/15 tabular-nums">{no}</div>)}
    {adaylar.map((a) => <div key={a.id} style={S(a.box)} className={clsx("absolute cursor-pointer rounded-sm border-2 border-dashed hover:bg-pine/10", a.emin ? "border-pine/60" : "border-sun")}><button type="button" onClick={() => onAday(a.id)} aria-label={`${a.n}. soruyu kâğıda ekle`} title={a.emin ? "Kâğıda ekle" : "Sınırından emin olunamadı, ekledikten sonra kontrol edin"} className={clsx("absolute -top-3.5 right-1 flex min-h-7 items-center gap-1 rounded-md px-2 text-[13px] font-semibold text-white", a.emin ? "bg-pine" : "bg-sun")}><Plus className="size-3.5" />Ekle</button></div>)}
    {marks.map((m) => <Isaretli key={kutuAdi(m.id, m.box)} m={m} S={S} parca={parca} onPick={onPick} onRemove={onRemove} />)}
    {busy.map((q) => <BekleyenKutu key={q.k} q={q} S={S} />)}{draft && <div style={S(draft)} className="pointer-events-none absolute border-2 border-rose bg-rose/10" />}
  </div>;
});
