"use client";
import { Download, KeyRound, PenLine, ScanLine } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { btn } from "@/components/btn";
import { GradeSubject } from "@/components/mufredat";
import { Button, Dialog, Field, Note, Progress, toast, Toggle } from "@/components/ui";
import { call, msg, upload } from "@/lib/istemci";
import type { Soru } from "./masa";
export interface PaperProps { kurum: string; ogretmen: string; sutun: number; kitapcik: boolean; optik: boolean; qs: Soru[]; klasik: boolean; sik: number; onClose: () => void; onSaved: (m: Map<string, string>) => void; onFresh: () => void }
interface Sonuc { id: string; optik?: string; grup: number; uyari: string[] }
export function Paper({ qs, klasik, sik, onClose, onSaved, onFresh, ...d }: PaperProps) {
  const [v, setV] = useState({ title: "", grade: null as number | null, subject: null as string | null, duration: 40 as number | null, kurum: d.kurum, ogretmen: d.ogretmen, sutun: klasik ? 1 : d.sutun, grup: 1 }), [bosluk, setBosluk] = useState(klasik), [ad, setAd] = useState(!!d.ogretmen), [form, setForm] = useState(false), [step, setStep] = useState<{ p: number; t: string } | null>(null), [done, setDone] = useState<Sonuc | null>(null), set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p })), miss = klasik ? [] : qs.flatMap((q, i) => (q.answer ? [] : [i + 1]));
  useEffect(() => document.getElementById("kagit-ad")?.focus(), []);
  const go = async () => { const paths = new Map(qs.filter((q) => q.path).map((q) => [q.id, q.path!])), wait = qs.filter((q) => !q.path); let n = 0; setStep({ p: 3, t: "Sorular yükleniyor" });
    try {
      const next = async () => { for (let q = wait.shift(); q; q = wait.shift()) { const t = q.blob.type || "image/png"; paths.set(q.id, await upload(new File([q.blob], "soru", { type: t }), { images: true })); setStep({ p: 5 + (++n / qs.length) * 70, t: `${n}/${qs.length} soru yüklendi` }); } };
      const r = await Promise.allSettled(Array.from({ length: 6 }, next)); onSaved(paths); const bad = r.find((x) => x.status === "rejected"); if (bad) throw (bad as PromiseRejectedResult).reason;
      setStep({ p: 82, t: "Kâğıt hazırlanıyor" });
      const { id } = await call<{ id: string }>("/api/kirp", "POST", { title: v.title, grade: v.grade, subject: v.subject, duration: v.duration, klasik, sik, kurum: v.kurum, ogretmen: ad ? v.ogretmen : "", sutun: v.sutun, aralik: bosluk ? (klasik ? 130 : 36) : 14, sorular: qs.map((q) => ({ path: paths.get(q.id), w: q.w, h: q.h, num: q.num, body: q.body, label: q.label, answer: klasik ? null : q.answer })) });
      const s: Sonuc = { id, grup: 1, uyari: [] };
      if (v.grup > 1) try { await call(`/api/sinavlar/${id}/kitapciklar`, "POST", { adet: v.grup }); s.grup = v.grup; } catch (e) { s.uyari.push(`Gruplar oluşturulamadı: ${msg(e)}`); }
      if (form && !klasik) try { s.optik = (await call<{ id: string }>("/api/optik", "POST", { tur: "sinav", exam_id: id, digits: 4, penalty: 0 })).id; } catch (e) { s.uyari.push(`Optik form oluşturulamadı: ${msg(e)}`); }
      setDone(s);
    } catch (e) { toast(msg(e), "kotu"); } finally { setStep(null); } };
  if (done) { const base = `/api/sinavlar/${done.id}/pdf`, A = btn("ikincil"); return <Dialog open wide onClose={onClose} title="Kâğıdınız hazır" footer={<><Button v="ikincil" onClick={onFresh}>Yeni kâğıda başla</Button><Link href={`/panel/sinavlar/${done.id}`} className={btn()}><PenLine className="size-4" />Editörde düzenle</Link></>}>
    {done.uyari.map((u) => <Note key={u} t="uyari" className="mb-3">{u}</Note>)}<div className="mb-4 flex flex-wrap gap-2">{done.grup > 1 ? <a className={btn()} href={`${base}?tur=zip`}><Download className="size-4" />Tüm grupları indir (ZIP)</a> : <a className={btn()} href={`${base}?indir=1`}><Download className="size-4" />PDF indir</a>}{!klasik && done.grup === 1 && <a className={A} href={`${base}?tur=anahtar&indir=1`}><KeyRound className="size-4" />Cevap anahtarı</a>}{done.optik && <a className={A} href={`/api/optik/${done.optik}/pdf`}><ScanLine className="size-4" />Optik form</a>}</div>
    <iframe title="Kâğıt önizlemesi" src={`${base}${done.grup > 1 ? "?kitapcik=A" : ""}`} className="hidden h-[58dvh] w-full rounded-xl border border-line sm:block" /><p className="mt-3 text-sm text-soft">Sınav, Sınavlarım sayfasına; sorular soru bankanıza kaydedildi.</p></Dialog>; }
  return <Dialog open onClose={() => { if (!step) onClose(); }} title="Kâğıdı oluştur" footer={step ? undefined : <><Button v="ikincil" onClick={onClose}>Vazgeç</Button><Button type="submit" form="kagit">Kâğıdı hazırla</Button></>}>
    {step ? <div className="py-8 text-center"><p className="mb-4 text-soft" aria-live="polite">{step.t}</p><Progress value={step.p} /></div> : <form id="kagit" className="space-y-4" onSubmit={(e) => { e.preventDefault(); void go(); }}>
      {miss.length > 0 && <Note t="uyari">{miss.length === qs.length ? "Hiçbir sorunun" : `${miss.slice(0, 12).join(", ")}${miss.length > 12 ? " ve diğer" : "."} ${miss.length > 12 ? "soruların" : "sorunun"}`} doğru şıkkı seçilmedi. Kâğıt yine de hazırlanır; cevap anahtarında bu sorular boş kalır.</Note>}
      <Field label="Sınav adı"><input className="alan" id="kagit-ad" required maxLength={200} value={v.title} onChange={(e) => set({ title: e.target.value })} placeholder="Örn. 2. Dönem 1. Yazılı" /></Field><Field label="Okul adı"><input className="alan" maxLength={160} value={v.kurum} onChange={(e) => set({ kurum: e.target.value })} placeholder="İsteğe bağlı" /></Field>
      <div className="grid gap-4 sm:grid-cols-2"><GradeSubject v={v} on={set} /><Field label="Süre (dk)"><input type="number" min={1} max={600} className="alan" value={v.duration ?? ""} onChange={(e) => set({ duration: +e.target.value || null })} /></Field><Field label="Sütun"><select className="alan" value={v.sutun} onChange={(e) => set({ sutun: +e.target.value })}><option value={1}>Tek sütun</option><option value={2}>İki sütun</option><option value={3}>Üç sütun</option></select></Field>
        <Field label="Gruplar" hint={d.kitapcik ? undefined : "Öğretmen Pro planında açılır"}><select className="alan" disabled={!d.kitapcik || qs.length < 2} value={v.grup} onChange={(e) => set({ grup: +e.target.value })}><option value={1}>Grup yok</option><option value={2}>A ve B</option><option value={3}>A, B ve C</option><option value={4}>A, B, C ve D</option></select></Field></div>
      <div><Toggle checked={bosluk} onChange={setBosluk} label={klasik ? "Sorular arasında çözüm boşluğu bırak" : "Sorular arasına boşluk bırak"} /><Toggle checked={ad} onChange={setAd} label="Kâğıda öğretmen adını ekle" />{ad && <input aria-label="Öğretmen adı" className="alan mb-2" maxLength={120} value={v.ogretmen} onChange={(e) => set({ ogretmen: e.target.value })} />}{!klasik && <Toggle checked={form} disabled={!d.optik} onChange={setForm} label="Optik form da hazırla" hint={d.optik ? "Öğrenci cevaplarını kamerayla okutabilirsiniz." : "Öğretmen Pro planında açılır"} />}</div></form>}</Dialog>;
}
