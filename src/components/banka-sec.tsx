"use client";
import clsx from "clsx";
import { useEffect, useState } from "react";
import { call, msg } from "@/lib/istemci";
import { DIFFS, GRADES, SOURCES, TYPES, type Question } from "@/lib/soru";
import { useSubjects } from "./mufredat";
import { QuestionView } from "./soru";
import { Button, Dialog, Empty, Pager, Skeleton, toast } from "./ui";
export type Filters = Record<"q" | "sinif" | "ders" | "konu" | "zorluk" | "tur" | "kaynak" | "kazanim", string>;
export const noFilter: Filters = { q: "", sinif: "", ders: "", konu: "", zorluk: "", tur: "", kaynak: "", kazanim: "" };
export function BankFilters({ f, on, full }: { f: Filters; on: (p: Partial<Filters>) => void; full?: boolean }) {
  const s = useSubjects(+f.sinif || null), sel = (k: keyof Filters, l: string, o: [string, string][]) => <select aria-label={l} className="alan" value={f[k]} onChange={(e) => on({ [k]: e.target.value })}><option value="">{l}</option>{o.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>;
  return <div className={clsx("grid grid-cols-2 gap-2", full ? "lg:grid-cols-4" : "sm:grid-cols-4")}><input type="search" aria-label="Soru ara" placeholder="Soru metni, konu ya da kaynak ara" className="alan col-span-2" value={f.q} onChange={(e) => on({ q: e.target.value })} />{sel("sinif", "Tüm sınıflar", GRADES.map((g) => [String(g), `${g}. sınıf`]))}{sel("ders", "Tüm dersler", s.map((x) => [x, x]))}{sel("zorluk", "Tüm zorluklar", Object.entries(DIFFS))}{sel("tur", "Tüm türler", Object.entries(TYPES))}{full && <>{sel("kaynak", "Tüm kaynaklar", Object.entries(SOURCES))}<input aria-label="Konu" placeholder="Konu ya da alt konu" className="alan" value={f.konu} onChange={(e) => on({ konu: e.target.value })} /></>}</div>;
}
export function useBank(f: Filters, page: number, key = 0) {
  const [d, setD] = useState<{ total: number; items: Question[] } | null>(null), [load, setLoad] = useState(true), qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), sayfa: String(page) }).toString();
  useEffect(() => { let on = true; setLoad(true); const t = setTimeout(() => call<{ total: number; items: Question[] }>(`/api/sorular?${qs}`).then((r) => on && setD(r), (e) => on && toast(msg(e), "kotu")).finally(() => on && setLoad(false)), 250); return () => { on = false; clearTimeout(t); }; }, [qs, key]); return { d, load };
}
export function BankPicker({ onClose, onPick, exclude, max = 200 }: { onClose: () => void; onPick: (q: Question[]) => void; exclude: string[]; max?: number }) {
  const [f, setF] = useState(noFilter), [page, setPage] = useState(1), [sel, setSel] = useState<Question[]>([]), { d, load } = useBank(f, page);
  return <Dialog open wide onClose={onClose} title="Bankadan soru seç" footer={<><span className="mr-auto self-center text-sm text-soft">{sel.length} soru seçildi</span><Button v="ikincil" onClick={onClose}>Vazgeç</Button><Button disabled={!sel.length} onClick={() => onPick(sel)}>Seçilenleri ekle</Button></>}><BankFilters f={f} on={(p) => { setF({ ...f, ...p }); setPage(1); }} />
    <div className={clsx("mt-4 space-y-3 transition-opacity", load && d && "opacity-60")}>{!d ? <><Skeleton className="h-28" /><Skeleton className="h-28" /></> : d.items.length ? d.items.map((q) => { const on = sel.some((x) => x.id === q.id), ex = exclude.includes(q.id); return <label key={q.id} className={clsx("flex gap-3 rounded-xl border p-4", on ? "border-pine bg-mint/50" : "border-line", ex && "opacity-50")}><input type="checkbox" className="mt-1 size-5 shrink-0 accent-[#0e6655]" disabled={ex || (!on && sel.length >= max)} checked={on} onChange={() => setSel(on ? sel.filter((x) => x.id !== q.id) : [...sel, q])} /><div className="min-w-0 flex-1">{ex && <p className="mb-1 text-sm">Bu sınavda var</p>}<QuestionView q={q} /></div></label>; }) : <Empty title="Uygun soru yok">Filtreleri değiştirin ya da önce bankanıza soru ekleyin.</Empty>}</div>{d && <Pager page={page} total={d.total} size={20} onPage={setPage} />}</Dialog>;
}
