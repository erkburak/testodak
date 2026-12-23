"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GradeSubject } from "@/components/mufredat";
import { Button, Field, toast } from "@/components/ui";
import { call, msg } from "@/lib/istemci";
export function NewExam() {
  const r = useRouter(), [v, setV] = useState<{ title: string; grade: number | null; subject: string | null; duration: number | null }>({ title: "", grade: null, subject: null, duration: 40 }), [busy, setBusy] = useState(false);
  return <form className="kart max-w-2xl space-y-4 p-5 sm:p-6" onSubmit={async (e) => { e.preventDefault(); setBusy(true); try { r.push(`/panel/sinavlar/${(await call<{ id: string }>("/api/sinavlar", "POST", v)).id}`); } catch (x) { toast(msg(x), "kotu"); setBusy(false); } }}><Field label="Sınav adı"><input className="alan" required maxLength={200} autoFocus value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} placeholder="Örn. 1. Dönem 2. Matematik Yazılısı" /></Field><div className="grid gap-4 sm:grid-cols-3"><GradeSubject v={v} on={(p) => setV({ ...v, ...p })} /><Field label="Süre (dk)"><input type="number" min={1} max={600} className="alan" value={v.duration ?? ""} onChange={(e) => setV({ ...v, duration: +e.target.value || null })} /></Field></div><Button type="submit" busy={busy}>Devam et</Button></form>;
}
