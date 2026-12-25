"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { QuestionCard } from "@/components/soru-karti";
import { Button, Note, PageHead, Progress, toast } from "@/components/ui";
import { call, isOpen, msg, useJob, type JobState } from "@/lib/istemci";
import type { Question } from "@/lib/soru";
export function Result({ job, p, qs }: { job: Pick<JobState, "id" | "status" | "message" | "error">; p: { subject: string; topic: string; grade: number; duration?: number | null; points?: number | null }; qs: Question[] }) {
  const r = useRouter(), open = isOpen(job.status), live = useJob(open ? job.id : null, () => r.refresh()), [busy, setBusy] = useState(false), bad = qs.filter((q) => q.verified === "supheli").length, title = [p.subject, p.topic].filter(Boolean).join(": ");
  const sinav = async () => { setBusy(true); try { r.push(`/panel/sinavlar/${(await call<{ id: string }>("/api/sinavlar", "POST", { title: `${title} Sınavı`.slice(0, 200), grade: p.grade, subject: p.subject, duration: p.duration ?? null, points: p.points ?? null, ids: qs.map((q) => q.id) })).id}`); } catch (e) { toast(msg(e), "kotu"); setBusy(false); } };
  return <><PageHead title={title || "Üretilen sorular"} action={qs.length > 0 && <Button busy={busy} onClick={sinav}>Sınav oluştur</Button>}>{!open && job.status !== "basarisiz" ? job.message : undefined}</PageHead>
    {open && <div className="kart mx-auto max-w-xl p-6 text-center"><p className="font-head text-lg font-semibold">Sorular hazırlanıyor</p><p className="mt-1 mb-4 text-soft" aria-live="polite">{live?.message ?? job.message}</p><Progress value={live?.progress ?? 2} /><p className="mt-4 text-sm text-faint">Bu sayfadan ayrılabilirsiniz, işlem arka planda sürer.</p></div>}
    {job.status === "basarisiz" && <Note t="kotu"><p>{job.error}</p><p>Kullandığınız soru hakkı geri verildi.</p></Note>}
    {qs.length > 0 && <><Note t={bad ? "uyari" : "notr"} className="mb-4">{bad ? `${bad} sorunun cevabı ikinci kontrolde farklı çıktı. Bunları kullanmadan önce mutlaka çözün.` : "Yapay zekâ hata yapabilir. Soruları ve cevapları sınava almadan önce gözden geçirin."}</Note><div className="space-y-4">{qs.map((q, i) => <QuestionCard key={q.id} q={q} no={i + 1} onChange={() => r.refresh()} />)}</div></>}</>;
}
