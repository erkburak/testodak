"use client";
import { Download, KeyRound, PenLine, ScanLine } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { btn } from "@/components/btn";
import { HeaderEditor } from "@/components/baslik";
import { GradeSubject } from "@/components/mufredat";
import { Button, Dialog, Field, Note, Progress, toast, Toggle } from "@/components/ui";
import { call, msg, upload } from "@/lib/istemci";
import type { BaslikAyar, Resmi } from "@/lib/sinav";
import type { Soru } from "./masa";
export interface PaperProps { bas: BaslikAyar; sutun: number; kitapcik: boolean; optik: boolean; qs: Soru[]; klasik: boolean; sik: number; bosluk: number; onClose: () => void; onSaved: (m: Map<string, string>) => void; onFresh: () => void }
interface Sonuc { id: string; optik?: string; grup: number; uyari: string[] }
const otoAd = (v: { grade: number | null; subject: string | null }, r: Resmi | null) => [v.grade && `${v.grade}. Sınıf`, v.subject, r?.donem && `${r.donem}. Dönem`, r?.no && `${r.no}.`, r ? `${r.tur.replace(/\s*sınavı?$/iu, "")} Sınavı` : "Sınav"].filter(Boolean).join(" ").slice(0, 200);
export function Paper({ qs, klasik, sik, bosluk, onClose, onSaved, onFresh, ...d }: PaperProps) {
  const [v, setV] = useState({ title: "", grade: null as number | null, subject: null as string | null, duration: 40 as number | null, sutun: klasik ? 1 : d.sutun, grup: 1 }), [bas, setBas] = useState<BaslikAyar>(() => (klasik && d.bas.resmi?.tur === "Çoktan Seçmeli Test" ? { ...d.bas, resmi: { ...d.bas.resmi, tur: "Yazılı" } } : d.bas)), [form, setForm] = useState(false), [step, setStep] = useState<{ p: number; t: string } | null>(null), [done, setDone] = useState<Sonuc | null>(null), set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p })), miss = klasik ? [] : qs.flatMap((q, i) => (q.answer ? [] : [i + 1]));
  const ad = v.title.trim() || otoAd(v, bas.baslikStil === "resmi" ? bas.resmi : null);
  const go = async () => { const paths = new Map(qs.filter((q) => q.path).map((q) => [q.id, q.path!])), wait = qs.filter((q) => !q.path); let n = 0; setStep({ p: 3, t: "Sorular yükleniyor" });
    try {
      const next = async () => { for (let q = wait.shift(); q; q = wait.shift()) { const t = q.blob.type || "image/png"; paths.set(q.id, await upload(new File([q.blob], "soru", { type: t }), { images: true })); setStep({ p: 5 + (++n / qs.length) * 70, t: `${n}/${qs.length} soru yüklendi` }); } };
      const r = await Promise.allSettled(Array.from({ length: 6 }, next)); onSaved(paths); const bad = r.find((x) => x.status === "rejected"); if (bad) throw (bad as PromiseRejectedResult).reason;
      setStep({ p: 82, t: "Kâğıt hazırlanıyor" });
      const { id } = await call<{ id: string }>("/api/kirp", "POST", { title: ad, grade: v.grade, subject: v.subject, duration: v.duration, klasik, sik, baslik: bas, sutun: v.sutun, bosluk, sorular: qs.map((q) => ({ path: paths.get(q.id), w: q.w, h: q.h, num: q.num, body: q.body, label: q.label, answer: klasik ? null : q.answer, grup: q.grup ?? null, bosluk: q.bosluk ?? null })) });
      const s: Sonuc = { id, grup: 1, uyari: [] };
      if (v.grup > 1) try { await call(`/api/sinavlar/${id}/kitapciklar`, "POST", { adet: v.grup }); s.grup = v.grup; } catch (e) { s.uyari.push(`Gruplar oluşturulamadı: ${msg(e)}`); }
      if (form && !klasik) try { s.optik = (await call<{ id: string }>("/api/optik", "POST", { tur: "sinav", exam_id: id, digits: 4, penalty: 0 })).id; } catch (e) { s.uyari.push(`Optik form oluşturulamadı: ${msg(e)}`); }
      setDone(s);
    } catch (e) { toast(msg(e), "kotu"); } finally { setStep(null); } };
  if (done) { const base = `/api/sinavlar/${done.id}/pdf`, A = btn("ikincil"); return <Dialog open wide onClose={onClose} title="Kâğıdınız hazır" footer={<><Button v="ikincil" onClick={onFresh}>Yeni kâğıda başla</Button><Link href={`/panel/sinavlar/${done.id}`} className={btn()}><PenLine className="size-4" />Editörde düzenle</Link></>}>
    {done.uyari.map((u) => <Note key={u} t="uyari" className="mb-3">{u}</Note>)}<div className="mb-4 flex flex-wrap gap-2">{done.grup > 1 ? <a className={btn()} href={`${base}?tur=zip`}><Download className="size-4" />Tüm grupları indir (ZIP)</a> : <a className={btn()} href={`${base}?indir=1`}><Download className="size-4" />PDF indir</a>}{!klasik && done.grup === 1 && <a className={A} href={`${base}?tur=anahtar&indir=1`}><KeyRound className="size-4" />Cevap anahtarı</a>}{done.optik && <a className={A} href={`/api/optik/${done.optik}/pdf`}><ScanLine className="size-4" />Optik form</a>}</div>
    <iframe title="Kâğıt önizlemesi" src={`${base}${done.grup > 1 ? "?kitapcik=A" : ""}`} className="hidden h-[58dvh] w-full rounded-xl border border-line sm:block" /><p className="mt-3 text-sm text-soft">Sınav, Sınavlarım sayfasına; sorular soru bankanıza kaydedildi.</p></Dialog>; }
  return <Dialog open wide onClose={() => { if (!step) onClose(); }} title="Kâğıdı oluştur" footer={step ? undefined : <><Button v="ikincil" onClick={onClose}>Vazgeç</Button><Button type="submit" form="kagit">Kâğıdı hazırla</Button></>}>
    {step ? <div className="py-8 text-center"><p className="mb-4 text-soft" aria-live="polite">{step.t}</p><Progress value={step.p} /></div> : <form id="kagit" className="space-y-4" onSubmit={(e) => { e.preventDefault(); void go(); }}>
      {miss.length > 0 && <Note t="uyari">{miss.length === qs.length ? "Hiçbir sorunun" : `${miss.slice(0, 12).join(", ")}${miss.length > 12 ? " ve diğer" : "."} ${miss.length > 12 ? "soruların" : "sorunun"}`} doğru şıkkı seçilmedi. Kâğıt yine de hazırlanır; cevap anahtarında bu sorular boş kalır.</Note>}
      <Field label="Sınav adı" hint="Sınavlarım listesinde bu adla görünür. Boş bırakırsanız kendiliğinden yazılır."><input className="alan" maxLength={200} value={v.title} onChange={(e) => set({ title: e.target.value })} placeholder={ad} /></Field>
      <div className="grid gap-4 sm:grid-cols-3"><GradeSubject v={v} on={set} /><Field label="Süre (dk)"><input type="number" min={1} max={600} className="alan" value={v.duration ?? ""} onChange={(e) => set({ duration: +e.target.value || null })} /></Field><Field label="Sütun"><select className="alan" value={v.sutun} onChange={(e) => set({ sutun: +e.target.value })}><option value={1}>Tek sütun</option><option value={2}>İki sütun</option><option value={3}>Üç sütun</option></select></Field>
        <Field label="Gruplar" hint={d.kitapcik ? undefined : "Ücretli paketlerde açılır"}><select className="alan" disabled={!d.kitapcik || qs.length < 2} value={v.grup} onChange={(e) => set({ grup: +e.target.value })}><option value={1}>Grup yok</option><option value={2}>A ve B</option><option value={3}>A, B ve C</option><option value={4}>A, B, C ve D</option></select></Field></div>
      <section aria-label="Kâğıdın başlığı"><h3 className="font-head font-semibold">Kâğıdın başlığı</h3><p className="mt-0.5 mb-3 text-sm text-soft">Bilgileri doldurdukça başlık kendiliğinden yazılır. Sınıf ve dersi yukarıdan seçin.</p><HeaderEditor v={bas} on={(p) => setBas((x) => ({ ...x, ...p }))} k={{ ...v, title: ad }} onTitle={(title) => set({ title })} /></section>
      <div><p className="mb-2 text-[15px] text-soft">Sorular arasında {bosluk} mm boşluk bırakılır{qs.some((q) => q.bosluk) ? "; ayrıca ayarladığınız sorularda kendi ölçüsü geçerlidir" : ""}. Soru listesinden değiştirebilirsiniz.</p>{!klasik && <Toggle checked={form} disabled={!d.optik} onChange={setForm} label="Optik form da hazırla" hint={d.optik ? "Öğrenci cevaplarını kamerayla okutabilirsiniz." : "Ücretli paketlerde açılır"} />}</div></form>}</Dialog>;
}
