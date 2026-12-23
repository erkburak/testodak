"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { QuestionCard } from "@/components/soru-karti";
import { Button, Note, PageHead, Progress, toast } from "@/components/ui";
import { call, isOpen, msg, useJob, type JobState } from "@/lib/istemci";
import type { Question } from "@/lib/soru";
export function Result({ job, p, qs, cost }: { job: Pick<JobState, "id" | "status" | "message" | "error">; p: { subject: string; topic: string; grade: number; duration?: number | null; points?: number | null }; qs: Question[]; cost: number }) {
  const r = useRouter(), open = isOpen(job.status), live = useJob(open ? job.id : null, () => r.refresh()), [busy, setBusy] = useState(""), bad = qs.filter((q) => q.verified === "supheli").length, title = [p.subject, p.topic].filter(Boolean).join(": ");
  const act = async (k: string, fn: () => Promise<void>) => { setBusy(k); try { await fn(); } catch (e) { toast(msg(e), "kotu"); } finally { setBusy(""); } }, ids = qs.map((q) => q.id);
  return <><PageHead title={title || "Üretilen sorular"} action={qs.length > 0 && <><Button v="ikincil" busy={busy === "b"} disabled={qs.every((q) => q.in_bank)} onClick={() => act("b", async () => { await call("/api/sorular/toplu", "POST", { islem: "banka", ids }); toast("Sorular bankanıza kaydedildi."); r.refresh(); })}>{qs.every((q) => q.in_bank) ? "Bankada" : "Bankaya kaydet"}</Button><Button busy={busy === "s"} onClick={() => act("s", async () => r.push(`/panel/sinavlar/${(await call<{ id: string }>("/api/sinavlar", "POST", { title: `${title} Sınavı`.slice(0, 200), grade: p.grade, subject: p.subject, duration: p.duration ?? null, points: p.points ?? null, ids })).id}`))}>Sınav oluştur</Button></>}>{!open && job.status !== "basarisiz" ? job.message : undefined}</PageHead>
    {open && <div className="kart mx-auto max-w-xl p-6 text-center"><p className="font-head text-lg font-semibold">Sorular hazırlanıyor</p><p className="mt-1 mb-4 text-soft" aria-live="polite">{live?.message ?? job.message}</p><Progress value={live?.progress ?? 2} /><p className="mt-4 text-sm text-faint">Bu sayfadan ayrılabilirsiniz, işlem arka planda sürer.</p></div>}
    {job.status === "basarisiz" && <Note t="kotu"><p>{job.error}</p><p>Kullanılan kredi iade edildi.</p></Note>}
    {qs.length > 0 && <><Note t={bad ? "uyari" : "notr"} className="mb-4">{bad ? `${bad} sorunun cevabı ikinci kontrolde farklı çıktı. Bunları kullanmadan önce mutlaka çözün.` : "Yapay zekâ hata yapabilir. Soruları ve cevapları sınava almadan önce gözden geçirin."}</Note><div className="space-y-4">{qs.map((q, i) => <QuestionCard key={q.id} q={q} no={i + 1} cost={cost} ai onChange={() => r.refresh()} />)}</div></>}</>;
}
