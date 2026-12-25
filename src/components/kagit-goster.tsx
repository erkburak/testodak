"use client";
import { useEffect, useRef, useState } from "react";
import { belgeAc, belgeKapat, ciz, type Belge } from "@/lib/kirp/belge";
import { Button } from "./ui";
function Yaprak({ b, no, en }: { b: Belge; no: number; en: number }) {
  const ref = useRef<HTMLCanvasElement>(null), { w, h } = b.pages[no - 1];
  useEffect(() => { let on = true; const r = ciz(b, no, { x: 0, y: 0, w, h }, (en / w) * Math.min(2, devicePixelRatio || 1)); r.done.then(() => { const c = ref.current; if (!on || !c) return; c.width = r.canvas.width; c.height = r.canvas.height; c.getContext("2d")!.drawImage(r.canvas, 0, 0); }, () => {}); return () => { on = false; r.cancel(); }; }, [b, no, en, w, h]);
  return <canvas ref={ref} role="img" aria-label={`Kâğıdın ${no}. sayfası`} style={{ width: en, height: (h / w) * en }} className="block bg-white" />;
}
/** Hazırlanan PDF'in kendisini gösterir. Öğretmen adı, son sayfada basıldığı yerde değiştirilebilir. */
export function KagitGoster({ url, ad, onAd }: { url: string; ad: string; onAd: (ad: string) => void }) {
  const kap = useRef<HTMLDivElement>(null), [en, setEn] = useState(0), [b, setB] = useState<Belge | null>(null), [hata, setHata] = useState(false), [tur, setTur] = useState(0), [yazi, setYazi] = useState(ad);
  useEffect(() => { const o = new ResizeObserver(() => { const w = kap.current?.clientWidth ?? 0; if (w) setEn(Math.min(820, w - 24)); }); o.observe(kap.current!); return () => o.disconnect(); }, []);
  useEffect(() => { let on = true, acik: Belge | null = null; setHata(false); void (async () => { try { const r = await fetch(url); if (!r.ok) throw new Error(); const x = await belgeAc(new File([await r.blob()], "kagit.pdf", { type: "application/pdf" })); if (!on) { belgeKapat(x); return; } acik = x; setB(x); } catch { if (on) setHata(true); } })(); return () => { on = false; if (acik) belgeKapat(acik); setB(null); }; }, [url, tur]);
  const k = b && en ? en / b.pages[0].w : 1;
  return <div ref={kap} className="min-h-64 rounded-xl bg-[#eceee8] py-3">{hata ? <div className="grid min-h-56 place-items-center text-center text-soft"><div><p className="mb-3">Önizleme açılamadı. PDF’i yine de indirebilirsiniz.</p><Button v="ikincil" s="s" onClick={() => setTur(tur + 1)}>Yeniden dene</Button></div></div> : !b || !en ? <div className="grid min-h-56 place-items-center text-soft" aria-live="polite">Önizleme açılıyor</div> :
    <div className="space-y-3">{b.pages.map((_, i) => <div key={i} className="relative mx-auto shadow-card" style={{ width: en }}><Yaprak b={b} no={i + 1} en={en} />
      {i === b.pages.length - 1 && <input aria-label="Öğretmen adı" title="Öğretmen adını buradan değiştirin" maxLength={120} placeholder="Öğretmen adı yazın" value={yazi} onChange={(e) => setYazi(e.target.value)} onBlur={() => { if (yazi.trim() !== ad.trim()) onAd(yazi.trim()); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} style={{ right: 36 * k - 5, bottom: 26 * k, width: b.pages[i].w * k * 0.38, height: Math.max(20, 17 * k), fontSize: Math.max(9, 10 * k) }} className="absolute rounded border border-dashed border-pine/60 bg-white px-1 text-right font-bold text-black placeholder:font-normal placeholder:text-faint hover:bg-mint focus:border-solid focus:border-pine focus:bg-mint focus:outline-none" />}</div>)}</div>}</div>;
}
