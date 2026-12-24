"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toWindow, WindowFields, type WinForm } from "@/components/online-ayar";
import { Button, Field, Note, Toggle } from "@/components/ui";
import { call, msg } from "@/lib/istemci";
interface E { id: string; title: string; n: number; duration: number | null }
export function PublishForm({ exams, initial, gelismis }: { exams: E[]; initial: string; gelismis: boolean }) {
  const r = useRouter(), of = (id: string) => String(exams.find((e) => e.id === id)?.duration ?? ""), [id, setId] = useState(initial), [w, setW] = useState<WinForm>({ start: "", end: "", duration: of(initial), show: "puan" }), [o, setO] = useState({ password: "", shuffle_questions: gelismis, shuffle_options: gelismis, ask_no: true, ask_class: true }), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const T = (k: "shuffle_questions" | "shuffle_options" | "ask_no" | "ask_class", label: string, hint?: string) => <Toggle disabled={!gelismis && k.startsWith("shuffle")} checked={o[k]} onChange={(v) => setO({ ...o, [k]: v })} label={label} hint={hint} />;
  return <form className="max-w-3xl space-y-5" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(""); try { const x = await call<{ id: string }>("/api/online", "POST", { exam_id: id, ...toWindow(w), ...o, password: o.password.trim() || null }); r.push(`/panel/online-sinavlar/${x.id}`); } catch (x) { setErr(msg(x)); setBusy(false); } }}>
    <section className="kart space-y-4 p-5"><Field label="Sınav"><select className="alan" value={id} onChange={(e) => { setId(e.target.value); setW({ ...w, duration: of(e.target.value) }); }}>{exams.map((e) => <option key={e.id} value={e.id}>{e.title} ({e.n} soru)</option>)}</select></Field><WindowFields v={w} on={(p) => setW({ ...w, ...p })} /></section>
    <section className="kart grid gap-x-8 p-5 sm:grid-cols-2"><div>{T("shuffle_questions", "Soruları karıştır", "Sabitlenen sorular ve gruplar korunur")}{T("shuffle_options", "Şıkları karıştır", "Görsel sorularda şık sırası değişmez")}</div><div>{T("ask_class", "Öğrenciden sınıfını iste")}{T("ask_no", "Öğrenciden okul numarasını iste", "Aynı numarayla ikinci kez girilemez")}</div><Field label="Sınav şifresi" hint="İsteğe bağlı, en az 4 karakter" className="mt-3 sm:col-span-2"><input className="alan max-w-xs" disabled={!gelismis} value={o.password} maxLength={60} autoComplete="off" onChange={(e) => setO({ ...o, password: e.target.value })} /></Field>{!gelismis && <p className="mt-3 text-sm text-soft sm:col-span-2">Karıştırma ve sınav şifresi, gelişmiş test ayarlarıdır. <Link href="/panel/abonelik" className="font-medium text-pine underline underline-offset-4">Paketleri karşılaştır</Link></p>}</section>
    {err && <Note t="kotu">{err}</Note>}<Button type="submit" s="l" busy={busy}>Sınavı yayınla</Button></form>;
}
