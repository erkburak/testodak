"use client";
import { Copy, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { call, isOpen, msg, useJob } from "@/lib/istemci";
import { DIFFS, questionIssues, SOURCES, TYPES, type Question, type QuestionInput } from "@/lib/soru";
import { QuestionView } from "./soru";
import { QuestionEditor } from "./soru-duzenle";
import { Badge, Button, confirmBox, Dialog, IconButton, Note, Progress, toast } from "./ui";
export function QuestionBadges({ q }: { q: Question }) { const n = questionIssues(q).length; return <div className="flex flex-wrap gap-1.5"><Badge>{TYPES[q.type]}</Badge><Badge>{DIFFS[q.difficulty]}</Badge>{q.grade && <Badge>{q.grade}. sınıf</Badge>}{q.subject && <Badge>{q.subject}</Badge>}{q.topic && <Badge>{q.topic}</Badge>}{q.verified === "uyumlu" && <Badge t="iyi">Cevap ikinci kontrolde aynı çıktı</Badge>}{q.verified === "supheli" && <Badge t="kotu">Cevabı kontrol edin</Badge>}{n > 0 && <Badge t="uyari">{n} eksik</Badge>}</div>; }
/** Yeniden yazma önerisi önce gösterilir; öğretmen uygulamadan soru değişmez. */
export function RewriteDialog({ q, cost, onClose, onDone }: { q: Question; cost: number; onClose: () => void; onDone: () => void }) {
  const [id, setId] = useState<string | null>(null), [busy, setBusy] = useState(false), job = useJob(id), s = job?.result?.suggestion as unknown as (QuestionInput & { verified: "yok" | "uyumlu" | "supheli" }) | undefined;
  const start = async (mode: string) => { setBusy(true); try { setId((await call<{ job: string }>(`/api/sorular/${q.id}/ai`, "POST", { mode })).job); } catch (e) { toast(msg(e), "kotu"); } finally { setBusy(false); } };
  const apply = async () => { setBusy(true); try { await call(`/api/sorular/${q.id}`, "PATCH", { question: { ...s!, images: q.images.filter((i) => i.kind === "orijinal"), use_image: false }, verified: s!.verified }); toast("Soru yenilendi."); onDone(); } catch (e) { toast(msg(e), "kotu"); } finally { setBusy(false); } };
  return <Dialog open onClose={onClose} title="Soruyu yeniden yaz" footer={s && <><Button v="ikincil" onClick={onClose}>Eski soruyu koru</Button><Button busy={busy} onClick={apply}>Bu soruyu kullan</Button></>}>
    {!id && <><p className="mb-4 text-soft">Yapay zekâ yeni bir öneri hazırlar. Siz onaylamadan soru değişmez. Bu işlem {cost} kredi kullanır.</p><div className="grid gap-2 sm:grid-cols-2">{([["yenile", "Benzer yeni soru"], ["kolay", "Daha kolay yap"], ["orta", "Orta düzeye getir"], ["zor", "Daha zor yap"]] as const).map(([m, t]) => <Button key={m} v="ikincil" disabled={busy} onClick={() => start(m)}>{t}</Button>)}</div></>}
    {id && (!job || isOpen(job.status)) && <div className="py-6"><p className="mb-3">{job?.message ?? "Başlatılıyor"}</p><Progress value={job?.progress ?? 0} /></div>}{job?.status === "basarisiz" && <Note t="kotu">{job.error}</Note>}{s && <QuestionView q={{ ...s, images: [] }} explain />}</Dialog>;
}
export function QuestionCard({ q, no, cost, ai, select, onChange, extra }: { q: Question; no?: number; cost: number; ai: boolean; select?: { on: boolean; set: (v: boolean) => void }; onChange: () => void; extra?: ReactNode }) {
  const [edit, setEdit] = useState(false), [re, setRe] = useState(false);
  const del = async () => { if (!(await confirmBox("Soruyu sil", "Soru, bankanızdan ve kullanıldığı sınavlardan kalıcı olarak silinir."))) return; try { await call(`/api/sorular/${q.id}`, "DELETE"); toast("Soru silindi."); onChange(); } catch (e) { toast(msg(e), "kotu"); } };
  const copy = async () => { try { await call("/api/sorular/toplu", "POST", { islem: "kopyala", ids: [q.id] }); toast("Kopya soru bankanıza eklendi."); onChange(); } catch (e) { toast(msg(e), "kotu"); } };
  return <article className="kart p-4 sm:p-5"><div className="mb-3 flex items-start gap-3">{select && <input type="checkbox" className="mt-1 size-5 shrink-0 accent-[#0e6655]" checked={select.on} onChange={(e) => select.set(e.target.checked)} aria-label="Soruyu seç" />}<div className="min-w-0 flex-1">{no && <span className="mb-1.5 block font-head font-semibold">{no}. soru</span>}<QuestionBadges q={q} /></div>
    <div className="-mt-1.5 -mr-1.5 flex shrink-0"><IconButton label="Düzenle" onClick={() => setEdit(true)}><Pencil /></IconButton>{ai && <IconButton label="Yapay zekâ ile yeniden yaz" onClick={() => setRe(true)}><RefreshCw /></IconButton>}<IconButton label="Çoğalt" onClick={copy}><Copy /></IconButton><IconButton label="Sil" onClick={del}><Trash2 /></IconButton></div></div>
    <QuestionView q={q} explain />{(q.source_label || extra) && <footer className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-sm text-faint"><span>{q.source_label ?? SOURCES[q.source]}</span>{extra}</footer>}
    {edit && <QuestionEditor initial={q} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); onChange(); }} />}{re && <RewriteDialog q={q} cost={cost} onClose={() => setRe(false)} onDone={() => { setRe(false); onChange(); }} />}</article>;
}
