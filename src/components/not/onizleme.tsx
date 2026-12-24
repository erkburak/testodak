"use client";
import clsx from "clsx";
import { FilePlus2, LoaderCircle, Trash2 } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Note, Skeleton } from "@/components/ui";
interface Yer { id: string; sayfa: number; y: number }
interface Belge { pdf: PDFDocumentProxy; yerler: Yer[]; oran: number[] }
/** Son oluşturulan gerçek PDF'i gösterir; ekranda görünen dosya ile indirilen dosya aynı motordan çıkar. */
export function Onizleme({ url, secili, sec, sayfaEkle, sayfaSil }: { url: string; secili: string | null; sec: (id: string) => void; sayfaEkle: (son: string | null) => void; sayfaSil: (ids: string[], no: number) => void }) {
  const [b, setB] = useState<Belge | null>(null), [yuk, setYuk] = useState(true), [hata, setHata] = useState(""), [tekrar, setTekrar] = useState(0), kap = useRef<HTMLDivElement>(null), [en, setEn] = useState(0);
  useEffect(() => { const e = kap.current; if (!e) return; const o = new ResizeObserver(() => { if (e.clientWidth) setEn(Math.min(900, e.clientWidth - 24)); }); o.observe(e); return () => o.disconnect(); }, []);
  useEffect(() => {
    const dur = new AbortController(); let on = true; setYuk(true); setHata("");
    void (async () => { try {
      const r = await fetch(url, { signal: dur.signal }); if (!r.ok) throw new Error((await r.json().catch(() => null))?.hata ?? "Önizleme hazırlanamadı."); const data = new Uint8Array(await r.arrayBuffer()), pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs"); pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs"; if (!on) return;
      const pdf = await pdfjs.getDocument({ data, wasmUrl: "/pdfjs/wasm/", iccUrl: "/pdfjs/iccs/", verbosity: 0 }).promise, d = [...((await pdf.getDestinations()) as unknown as Map<string, [never, unknown, number, number]>)], yerler: Yer[] = [], oran: number[] = [];
      for (const [k, v] of d) if (k.startsWith("b-")) yerler.push({ id: k.slice(2), sayfa: await pdf.getPageIndex(v[0]), y: v[3] }); for (let i = 1; i <= pdf.numPages; i++) { const w = (await pdf.getPage(i)).getViewport({ scale: 1 }); oran.push(w.height / w.width); for (const y of yerler) if (y.sayfa === i - 1) y.y = 1 - y.y / w.height; }
      yerler.sort((x, y) => x.sayfa - y.sayfa || x.y - y.y); if (!on) { void pdf.loadingTask.destroy(); return; } setB((eski) => { if (eski) setTimeout(() => void eski.pdf.loadingTask.destroy(), 1500); return { pdf, yerler, oran }; });
    } catch (e) { if (on) setHata((e as Error).name === "TypeError" ? "Bağlantı kurulamadı. İnternetinizi kontrol edin." : (e as Error).message); } finally { if (on) setYuk(false); } })();
    return () => { on = false; dur.abort(); };
  }, [url, tekrar]);
  const git = useRef<string | null>(null); useEffect(() => { if (!secili || !b || git.current === secili) return; git.current = secili; const y = b.yerler.find((x) => x.id === secili), k = kap.current; if (!y || !k) return; const p = k.querySelector<HTMLElement>(`[data-sayfa="${y.sayfa}"]`); if (p) { const h = p.offsetTop + y.y * p.offsetHeight; if (h < k.scrollTop + 40 || h > k.scrollTop + k.clientHeight - 120) k.scrollTo({ top: h - 90, behavior: "smooth" }); } }, [secili, b]);
  return <div className="relative h-full"><div ref={kap} className="h-full overflow-y-auto overscroll-contain rounded-xl bg-ink/[0.06] p-3" aria-busy={yuk}>
    {hata && <Note t="kotu" className="mb-3"><p>{hata}</p><Button className="mt-2" s="s" v="ikincil" onClick={() => setTekrar((n) => n + 1)}>Yeniden dene</Button></Note>}
    {!b && !hata && <Skeleton className="mx-auto aspect-[1/1.41] w-full max-w-[900px]" />}
    {b && en > 0 && b.oran.map((o, i) => { const l = b.yerler.filter((y) => y.sayfa === i), a = l.find((y) => y.id === secili); return <div key={i} className="mx-auto mb-3" style={{ width: en }}>
      <div data-sayfa={i} className="relative cursor-pointer bg-white shadow-card" style={{ height: Math.round(en * o) }} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(), y = (e.clientY - r.top) / r.height, h = l.filter((x) => x.y <= y).at(-1) ?? b.yerler.filter((x) => x.sayfa < i).at(-1); if (h) { git.current = h.id; sec(h.id); } }}><Sayfa pdf={b.pdf} no={i + 1} en={en} />{a && <span aria-hidden className="absolute left-1.5 w-1 rounded-full bg-rose" style={{ top: `${a.y * 100}%`, height: 26 }} />}</div>
      <div className="flex items-center justify-between gap-2 py-1.5 text-[13px] text-soft"><span>{i + 1} / {b.oran.length}</span><span className="flex gap-1"><Button v="sade" s="s" onClick={() => sayfaEkle((l.at(-1) ?? b.yerler.filter((x) => x.sayfa < i).at(-1))?.id ?? null)}><FilePlus2 className="size-4" />Sayfa ekle</Button>{b.oran.length > 1 && <Button v="sade" s="s" disabled={!l.length} title={l.length ? undefined : "Bu sayfa önceki bölümün devamı"} onClick={() => sayfaSil(l.map((x) => x.id), i + 1)}><Trash2 className="size-4" />Sayfayı sil</Button>}</span></div></div>; })}
  </div>{yuk && b && <div className="pointer-events-none absolute top-5 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-3 py-1.5 text-sm text-white"><LoaderCircle className="size-4 animate-spin" />Yenileniyor</div>}</div>;
}
function Sayfa({ pdf, no, en }: { pdf: PDFDocumentProxy; no: number; en: number }) {
  const k = useRef<HTMLDivElement>(null), [gor, setGor] = useState(false), [boya, setBoya] = useState(false);
  useEffect(() => { const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) setGor(true); }, { rootMargin: "800px" }); o.observe(k.current!); return () => o.disconnect(); }, []);
  const ciz = useCallback(async (dur: () => boolean) => { const p = await pdf.getPage(no), v0 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: (en / v0.width) * Math.min(2, window.devicePixelRatio || 1) }), c = document.createElement("canvas"); c.width = v.width; c.height = v.height; c.className = "block size-full"; await p.render({ canvas: c, viewport: v, intent: "print" }).promise; if (!dur()) { k.current?.replaceChildren(c); setBoya(true); } }, [pdf, no, en]);
  useEffect(() => { if (!gor) return; let off = false; ciz(() => off).catch(() => {}); return () => { off = true; }; }, [gor, ciz]);
  return <div ref={k} role="img" aria-label={`${no}. sayfanın önizlemesi`} className={clsx("size-full", !boya && "animate-pulse")} />;
}
