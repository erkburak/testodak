"use client";
import { ChevronDown, Download, KeyRound, ScanLine } from "lucide-react";
import { useRef, useState } from "react";
import { btn } from "@/components/btn";
import { BaslikAna, BaslikEk, BaslikKaydet, KagitKutusu } from "@/components/baslik";
import { KagitGoster } from "@/components/kagit-goster";
import { GradeSubject } from "@/components/mufredat";
import { Button, Dialog, Field, Note, Progress, toast, Toggle } from "@/components/ui";
import { call, msg, upload } from "@/lib/istemci";
import type { Resmi } from "@/lib/sinav";
import { GORSEL_YOK, type KagitAyar } from "@/lib/taslak";
import type { Soru } from "./masa";
export interface PaperProps { kitapcik: boolean; optik: boolean; qs: Soru[]; klasik: boolean; sik: number; bosluk: number; ayar: KagitAyar; onAyar: (p: Partial<KagitAyar>) => void; /** Bu çalışmadan daha önce hazırlanan sınav */ sinav: string | null; onSinav: (id: string) => void; onClose: () => void; onSaved: (m: Map<string, string>) => void; onTaslak: () => Promise<void> }
interface Sonuc { id: string; optik?: string; grup: number; uyari: string[] }
export const otoAd = (v: { grade: number | null; subject: string | null }, r: Resmi | null) => [v.grade && `${v.grade}. Sınıf`, v.subject, r?.donem && `${r.donem}. Dönem`, r?.no && `${r.no}.`, r ? `${r.tur.replace(/\s*sınavı?$/iu, "")} Sınavı` : "Sınav"].filter(Boolean).join(" ").slice(0, 200);
/** Görselleri altışar altışar yükler. */
export async function altili<T>(l: T[], fn: (x: T) => Promise<void>) { const q = [...l], r = await Promise.allSettled(Array.from({ length: 6 }, async () => { for (let x = q.shift(); x !== undefined; x = q.shift()) await fn(x); })), k = r.find((x) => x.status === "rejected"); if (k) throw (k as PromiseRejectedResult).reason; }
export const gorselYukle = (b: Blob) => upload(new File([b], "soru", { type: b.type || "image/png" }), { images: true });
export function Paper({ qs, klasik, sik, bosluk, ayar: v, onAyar: set, sinav, onSinav, onClose, onSaved, onTaslak, ...d }: PaperProps) {
  const [step, setStep] = useState<{ p: number; t: string } | null>(null), [done, setDone] = useState<Sonuc | null>(null), [tb, setTb] = useState(false), kayit = useRef<Promise<unknown>>(Promise.resolve()), bas = v.bas, miss = klasik ? [] : qs.flatMap((q, i) => (q.answer ? [] : [i + 1]));
  const ad = v.title.trim() || otoAd(v, bas.resmi), k = { title: ad, grade: v.grade, subject: v.subject, duration: v.duration }, onBas = (p: Partial<KagitAyar["bas"]>) => set({ bas: { ...bas, ...p } }), grup = d.kitapcik && qs.length > 1 ? v.grup : 1;
  const go = async (bastan = false): Promise<void> => { const paths = new Map(bastan ? [] : qs.filter((q) => q.path).map((q) => [q.id, q.path!])); let n = paths.size; setStep({ p: 3, t: "Sorular yükleniyor" });
    try {
      try { await altili(qs.filter((q) => !paths.has(q.id)), async (q) => { paths.set(q.id, await gorselYukle(q.blob)); setStep({ p: 5 + (++n / qs.length) * 70, t: `${n}/${qs.length} soru yüklendi` }); }); } finally { onSaved(paths); }
      setStep({ p: 82, t: "Kâğıt hazırlanıyor" });
      const { id } = await call<{ id: string }>("/api/kirp", "POST", { title: ad, grade: v.grade, subject: v.subject, duration: v.duration, klasik, sik, baslik: bas, sutun: v.sutun, bosluk, sinav, sorular: qs.map((q) => ({ path: paths.get(q.id), w: q.w, h: q.h, num: q.num, body: q.body, label: q.label, answer: klasik ? null : q.answer, grup: q.grup ?? null, bosluk: q.bosluk ?? null })) }); onSinav(id);
      const s: Sonuc = { id, grup: 1, uyari: [] };
      if (grup > 1) try { await call(`/api/sinavlar/${id}/kitapciklar`, "POST", { adet: grup }); s.grup = grup; } catch (e) { s.uyari.push(`Gruplar oluşturulamadı: ${msg(e)}`); }
      if (v.form && d.optik && !klasik) try { s.optik = (await call<{ id: string }>("/api/optik", "POST", { tur: "sinav", exam_id: id, digits: 4, penalty: 0 })).id; } catch (e) { s.uyari.push(`Optik form oluşturulamadı: ${msg(e)}`); }
      setDone(s);
    } catch (e) { if (!bastan && msg(e) === GORSEL_YOK) return go(true); toast(msg(e), "kotu"); } finally { setStep(null); } };
  const taslak = async () => { setTb(true); try { await kayit.current; await onTaslak(); } finally { setTb(false); } };
  if (done) { const base = `/api/sinavlar/${done.id}/pdf`, A = `${btn("ikincil")} whitespace-nowrap max-sm:flex-1`, adYaz = (ogretmen: string) => { onBas({ ogretmen, imza: !!ogretmen }); kayit.current = call(`/api/sinavlar/${done.id}`, "PATCH", { ogretmen }).catch((e) => toast(msg(e), "kotu")); };
    // Ad kutusundan çıkıp hemen indirene de yeni ad basılsın diye önce kayıt beklenir.
    const indir = async () => { await kayit.current; const a = document.createElement("a"); a.href = done.grup > 1 ? `${base}?tur=zip` : `${base}?indir=1`; a.click(); };
    return <Dialog open wide onClose={onClose} title="Kâğıdınız hazır" footer={<><Button v="ikincil" className="max-sm:flex-1" onClick={onClose}>Soruları düzenle</Button><Button v="ikincil" className="whitespace-nowrap max-sm:flex-1 sm:mr-auto" busy={tb} onClick={() => void taslak()}>Taslak olarak kaydet</Button>{done.optik && <a className={A} href={`/api/optik/${done.optik}/pdf`}><ScanLine className="size-4" />Optik form</a>}{!klasik && done.grup === 1 && <a className={A} href={`${base}?tur=anahtar&indir=1`}><KeyRound className="size-4" />Cevap anahtarı</a>}<Button className="whitespace-nowrap max-sm:flex-1" onClick={() => void indir()}><Download className="size-4" />{done.grup > 1 ? "Tüm grupları indir" : "PDF indir"}</Button></>}>
      {done.uyari.map((u) => <Note key={u} t="uyari" className="mb-3">{u}</Note>)}<KagitGoster url={`${base}${done.grup > 1 ? "?kitapcik=A" : ""}`} ad={bas.imza ? bas.ogretmen : ""} onAd={adYaz} /></Dialog>; }
  return <Dialog open wide onClose={() => { if (!step) onClose(); }} title="Kâğıdı oluştur" footer={step ? undefined : <><Button v="ikincil" onClick={onClose}>Vazgeç</Button><Button type="submit" form="kagit">Kâğıdı hazırla</Button></>}>
    {step ? <div className="py-8 text-center"><p className="mb-4 text-soft" aria-live="polite">{step.t}</p><Progress value={step.p} /></div> : <form id="kagit" className="space-y-4" onSubmit={(e) => { e.preventDefault(); void go(); }}>
      {miss.length > 0 && <Note t="uyari">{miss.length === qs.length ? "Soruların doğru şıkkı seçilmedi; cevap anahtarı boş kalır." : `${miss.slice(0, 12).join(", ")}${miss.length > 12 ? " ve diğer soruların" : ". sorunun"} doğru şıkkı seçilmedi; cevap anahtarında boş kalır.`}</Note>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-6"><GradeSubject v={v} on={set} /><BaslikAna v={bas} on={onBas} /></div>
      <KagitKutusu v={bas} on={onBas} k={k}><p className="mt-4 rounded-lg border border-dashed border-line2 py-7 text-center text-soft">{qs.length} soru burada yer alacak</p></KagitKutusu>
      <details className="group rounded-xl border border-line"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 font-medium [&::-webkit-details-marker]:hidden">Diğer ayarlar<ChevronDown className="size-5 text-soft transition-transform group-open:rotate-180" /></summary><div className="space-y-4 border-t border-line p-4"><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="Sütun"><select className="alan" value={v.sutun} onChange={(e) => set({ sutun: +e.target.value })}><option value={1}>Tek sütun</option><option value={2}>İki sütun</option><option value={3}>Üç sütun</option></select></Field><Field label="Gruplar" hint={d.kitapcik ? undefined : "Ücretli paketlerde"}><select className="alan" disabled={!d.kitapcik || qs.length < 2} value={grup} onChange={(e) => set({ grup: +e.target.value })}><option value={1}>Grup yok</option><option value={2}>A ve B</option><option value={3}>A, B ve C</option><option value={4}>A, B, C ve D</option></select></Field><Field label="Süre (dk)"><input type="number" min={1} max={600} className="alan" value={v.duration ?? ""} onChange={(e) => set({ duration: Math.min(600, Math.max(0, Math.round(+e.target.value))) || null })} /></Field><Field label="Listede görünecek ad"><input className="alan" maxLength={200} value={v.title} onChange={(e) => set({ title: e.target.value })} placeholder={ad} /></Field><BaslikEk v={bas} on={onBas} k={k} /></div>
        {!klasik && <Toggle checked={v.form && d.optik} disabled={!d.optik} onChange={(form) => set({ form })} label="Optik form da hazırla" hint={d.optik ? undefined : "Ücretli paketlerde açılır"} />}<BaslikKaydet v={bas} /></div></details></form>}</Dialog>;
}
