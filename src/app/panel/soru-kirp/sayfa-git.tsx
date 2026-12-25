"use client";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { IconButton } from "@/components/ui";
import type { Belge } from "@/lib/kirp/belge";
import { onizlemeYer } from "@/lib/kirp/onizleme";
import { kaydirildi } from "@/lib/kirp/sira";
/** Kaydırdıkça bulunulan sayfayı gösterir; numara yazılınca o sayfaya geçer. Yakınlaştırınca aynı yerde kalınır. */
export function SayfaGit({ view, docs, width }: { view: RefObject<HTMLDivElement | null>; docs: Belge[]; width: number }) {
  const [yer, setYer] = useState({ doc: docs[0].id, no: 1 }), [yazi, setYazi] = useState<string | null>(null), son = useRef<{ key: string; oran: number } | null>(null), bekle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), eski = useRef(width);
  const bul = useCallback((key: string) => view.current?.querySelector<HTMLElement>(`[data-sayfa="${key}"]`), [view]);
  // Görünen alanın üst üçte birine denk gelen sayfa, bulunulan sayfadır.
  const olc = useCallback(() => { const v = view.current; if (!v) return; const r = v.getBoundingClientRect(); if (!r.height) return; const cizgi = r.top + r.height / 3; let sec: HTMLElement | null = null; for (const e of v.querySelectorAll<HTMLElement>("[data-sayfa]")) { if (sec && e.getBoundingClientRect().top > cizgi) break; sec = e; } if (!sec) return;
    const b = sec.getBoundingClientRect(), key = sec.dataset.sayfa!, i = key.lastIndexOf("-"), doc = key.slice(0, i), no = +key.slice(i + 1); son.current = { key, oran: (r.top - b.top) / b.height }; setYer((y) => (y.doc === doc && y.no === no ? y : { doc, no })); }, [view]);
  useEffect(() => { const v = view.current; if (!v) return; let raf = 0; const f = () => { kaydirildi(); cancelAnimationFrame(raf); raf = requestAnimationFrame(olc); }; f(); v.addEventListener("scroll", f, { passive: true }); return () => { cancelAnimationFrame(raf); v.removeEventListener("scroll", f); }; }, [view, docs, olc]);
  useLayoutEffect(() => { if (eski.current === width) return; eski.current = width; const v = view.current, s = son.current, e = s && bul(s.key); if (!v || !e) return; const b = e.getBoundingClientRect(); v.scrollTop += b.top - v.getBoundingClientRect().top + s.oran * b.height; }, [width, view, bul]);
  useEffect(() => () => clearTimeout(bekle.current), []);
  useEffect(() => { const b = docs.find((x) => x.id === yer.doc); if (b) onizlemeYer(b, yer.no); }, [docs, yer]);
  const d = docs.find((x) => x.id === yer.doc) ?? docs[0], n = d.pages.length, sira = docs.findIndex((x) => x.id === d.id);
  const git = (doc: string, no: number) => { const v = view.current, e = bul(`${doc}-${no}`); if (v && e) { v.scrollTop += e.getBoundingClientRect().top - v.getBoundingClientRect().top - 12; setYer({ doc, no }); } };
  const yaz = (t: string, bitti: boolean) => { clearTimeout(bekle.current); const no = Math.min(n, parseInt(t, 10)), f = () => { if (no >= 1 && no !== yer.no) git(d.id, no); }; if (bitti) { f(); setYazi(null); } else bekle.current = setTimeout(f, 450); };
  const geri = yer.no > 1 ? [d.id, yer.no - 1] as const : sira > 0 ? [docs[sira - 1].id, docs[sira - 1].pages.length] as const : null, ileri = yer.no < n ? [d.id, yer.no + 1] as const : sira < docs.length - 1 ? [docs[sira + 1].id, 1] as const : null;
  return <div className="flex shrink-0 items-center"><IconButton label="Önceki sayfa" className="max-sm:!hidden" disabled={!geri} onClick={() => geri && git(...geri)}><ChevronUp /></IconButton><label className="flex items-center gap-1.5 text-sm whitespace-nowrap text-soft tabular-nums"><span className="max-xl:sr-only">Sayfa</span><input inputMode="numeric" autoComplete="off" aria-label={`Sayfa numarası, ${n} sayfanın içinde`} title="Gitmek istediğiniz sayfayı yazın" value={yazi ?? String(yer.no)} onFocus={(e) => { setYazi(String(yer.no)); e.currentTarget.select(); }} onClick={(e) => { if (yazi === String(yer.no)) e.currentTarget.select(); }} onChange={(e) => { const t = e.target.value.replace(/\D/g, "").slice(0, 5); setYazi(t); yaz(t, false); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } if (e.key === "Escape") { clearTimeout(bekle.current); setYazi(String(yer.no)); } }} onBlur={() => yaz(yazi ?? "", true)} className="h-9 w-12 rounded-lg border border-line2 bg-white text-center text-[15px] font-medium text-ink focus:border-pine focus:outline-none" />/ {n}</label><IconButton label="Sonraki sayfa" className="max-sm:!hidden" disabled={!ileri} onClick={() => ileri && git(...ileri)}><ChevronDown /></IconButton></div>;
}
