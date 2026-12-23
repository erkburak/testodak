"use client";
import { CheckCircle2, Flashlight, LoaderCircle, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Dialog, Note, Progress } from "@/components/ui";
import { call, msg } from "@/lib/istemci";
import { jpeg, pages, reader, ScanError, type Read } from "@/lib/optik/istemci";
import { sheets } from "@/lib/optik/not";
import type { Reading } from "@/lib/optik/oku";
import type { Form } from "@/lib/optik/sunucu";
interface Saved { id: string; dup: boolean; form: Form }
const send = async (id: string, r: Read, reading: Reading = r.reading) => call<Saved>(`/api/optik/${id}/tarama`, "POST", { kod: reading.kod, number: reading.number, booklet: reading.booklet, answers: reading.answers, conf: reading.conf, confidence: reading.confidence, image: await jpeg(r.sheet) });
const sig = (r: Reading) => [r.kod, r.number, r.booklet, ...r.answers].join("|"), empty = (r: Reading) => !r.number && !r.answers.some(Boolean);
const line = (s: Saved) => { const x = s.form.scans.find((k) => k.id === s.id); return !x ? "Kaydedildi" : `${x.name || x.number || "Numarasız"}${s.dup ? ": daha önce okunmuş" : x.status === "tamam" ? `: ${x.result.correct} doğru, ${x.result.wrong} yanlış` : `: ${x.issues.join(", ")}`}`; };
/** Okumalar tutmazsa ayrışan yerler belirsiz sayılır; tek kareye güvenilmez. */
export function merge(l: Reading[]): Reading { const a = l[l.length - 1], same = (f: (r: Reading) => string) => l.every((r) => f(r) === f(a)); return { ...a, number: same((r) => r.number) ? a.number : a.number ? "?" : "", booklet: same((r) => r.booklet) ? a.booklet : "?", answers: a.answers.map((x, i) => (same((r) => r.answers[i]) ? x : "?")), conf: a.conf.map((c, i) => (same((r) => r.answers[i]) ? c : 0.2)) }; }
export function Live({ form, onForm, onClose }: { form: Form; onForm: (f: Form) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null), track = useRef<MediaStreamTrack | null>(null), [err, setErr] = useState(""), [tip, setTip] = useState("Kamera açılıyor"), [ok, setOk] = useState<{ t: string; warn: boolean } | null>(null), [n, setN] = useState(0), [torch, setTorch] = useState<boolean | null>(null), specs = useMemo(() => sheets(form.layout, form.kod).map((s) => s.spec), [form.id]); // eslint-disable-line
  const cb = useRef(onForm); useEffect(() => { cb.current = onForm; });
  useEffect(() => {
    let on = true, stream: MediaStream | null = null; const r = reader(specs);
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setErr("Bu tarayıcı kamerayı desteklemiyor. Fotoğraf çekip dosya olarak yükleyebilirsiniz."); return; }
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } } }); } catch (e) { const k = (e as Error).name; if (on) setErr(k === "NotAllowedError" ? "Kamera izni verilmedi. Tarayıcının adres çubuğundan kameraya izin verip yeniden deneyin." : k === "NotFoundError" ? "Kamera bulunamadı. Fotoğraf ya da PDF yükleyebilirsiniz." : "Kamera açılamadı. Başka bir uygulama kullanıyor olabilir."); return; }
      if (!on) { stream.getTracks().forEach((t) => t.stop()); return; } const v = video.current!; v.srcObject = stream; await v.play().catch(() => {}); track.current = stream.getVideoTracks()[0]; if ((track.current.getCapabilities?.() as { torch?: boolean } | undefined)?.torch) setTorch(false); setTip("Kâğıdın dört köşesini çerçeveye alın");
      let last = "", hist: Reading[] = [];
      while (on) {
        await new Promise((k) => setTimeout(k, 120)); if (!on || !v.videoWidth || document.visibilityState !== "visible") continue;
        try {
          const x = await r.read(v, v.videoWidth, v.videoHeight, 1600); if (!on) break; const s = sig(x.reading); if (s === last) { hist = []; setTip("Kaydedildi, sıradaki kâğıdı gösterin"); continue; } if (empty(x.reading)) { setTip("Bu kâğıtta işaret görünmüyor"); continue; }
          hist = [...hist, x.reading].slice(-5); const hit = hist.length > 1 && sig(hist[hist.length - 2]) === s; if (!hit && hist.length < 5) { setTip("Sabit tutun"); continue; }
          const m = hit ? x.reading : merge(hist); setTip("Kaydediliyor"); const d = await send(form.id, x, m); last = s; hist = []; cb.current(d.form); if (!on) break; const k = d.form.scans.find((q) => q.id === d.id); setOk({ t: line(d), warn: d.dup || k?.status !== "tamam" }); if (!d.dup) setN((q) => q + 1); navigator.vibrate?.(k?.status === "tamam" ? 60 : [60, 60, 60]);
        } catch (e) { if (!on) break; if (e instanceof ScanError) { if (e.code === "kose") { hist = []; } setTip(e.code === "kose" ? "Kâğıdın dört köşesini çerçeveye alın" : e.message); } else { setTip(msg(e)); await new Promise((k) => setTimeout(k, 2500)); } }
      }
    })();
    return () => { on = false; r.close(); stream?.getTracks().forEach((t) => t.stop()); };
  }, [form.id, specs]);
  return <Dialog open onClose={onClose} title="Kamerayla oku" footer={<><span className="mr-auto self-center text-soft tabular-nums">{n} kâğıt okundu</span>{torch !== null && <Button v="ikincil" aria-pressed={torch} onClick={() => { void track.current?.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }).then(() => setTorch(!torch), () => setTorch(null)); }}><Flashlight className="size-4" />Işık</Button>}<Button onClick={onClose}>Bitir</Button></>}>{err ? <Note t="kotu">{err}</Note> : <><div className="relative mx-auto aspect-[3/4] max-h-[58dvh] overflow-hidden rounded-xl bg-ink"><video ref={video} muted playsInline className="size-full object-contain" /><p role="status" className="absolute inset-x-3 bottom-3 rounded-lg bg-ink/80 px-3 py-2 text-center text-[15px] text-white">{tip}</p></div>{ok ? <Note t={ok.warn ? "uyari" : "iyi"} className="mt-3">{ok.t}</Note> : <p className="mt-3 text-sm text-soft">Kâğıdı düz ve aydınlık bir yere koyun. Okununca kendiliğinden kaydedilir; düğmeye basmanız gerekmez.</p>}</>}</Dialog>;
}
interface Line { name: string; t: string; s: "iyi" | "uyari" | "kotu" }
export function Bulk({ form, files, onForm, onClose }: { form: Form; files: File[]; onForm: (f: Form) => void; onClose: () => void }) {
  const [l, setL] = useState<Line[]>([]), [end, setEnd] = useState(false), stop = useRef(false), cb = useRef(onForm); useEffect(() => { cb.current = onForm; });
  useEffect(() => {
    let on = true; const r = reader(sheets(form.layout, form.kod).map((s) => s.spec)), add = (x: Line) => on && setL((k) => [...k, x]); stop.current = false;
    (async () => { await Promise.resolve(); if (!on) return;
      for await (const p of pages(files, (name, t) => add({ name, t, s: "kotu" }))) { if (!on || stop.current) break; try { const x = await r.read(p.src, p.w, p.h); if (!on) break; if (empty(x.reading)) { add({ name: p.name, t: "Kâğıtta işaret yok, kaydedilmedi", s: "uyari" }); continue; } const d = await send(form.id, x); cb.current(d.form); add({ name: p.name, t: line(d), s: d.dup || d.form.scans.find((k) => k.id === d.id)?.status !== "tamam" ? "uyari" : "iyi" }); } catch (e) { add({ name: p.name, t: msg(e), s: "kotu" }); } }
      if (on) setEnd(true); r.close(); })();
    return () => { on = false; r.close(); };
  }, [files]); // eslint-disable-line
  const bad = l.filter((x) => x.s === "kotu").length;
  return <Dialog open onClose={end ? onClose : () => {}} title="Kâğıtlar okunuyor" footer={end ? <Button onClick={onClose}>Tamam</Button> : <Button v="ikincil" onClick={() => { stop.current = true; }}>Durdur</Button>}>{end ? <Note t={bad ? "uyari" : "iyi"}>{l.length} sayfadan {l.length - bad} tanesi okundu.{bad > 0 && ` ${bad} sayfa okunamadı; bu kâğıtları daha düz ve aydınlık çekip yeniden yükleyin.`}</Note> : <p role="status" className="flex items-center gap-2 text-soft"><LoaderCircle className="size-4 animate-spin" />{l.length} sayfa tamamlandı</p>}{!end && files.length > 1 && <div className="mt-3"><Progress value={Math.min(95, (l.length / files.length) * 100)} label="Okuma ilerlemesi" /></div>}<ul className="mt-4 divide-y divide-line">{l.map((x, i) => <li key={i} className="flex gap-2.5 py-2.5 text-[15px]">{x.s === "iyi" ? <CheckCircle2 className="mt-0.5 size-[18px] shrink-0 text-pine" /> : <TriangleAlert className={`mt-0.5 size-[18px] shrink-0 ${x.s === "kotu" ? "text-rose" : "text-sun"}`} />}<span className="min-w-0"><span className="block truncate text-sm text-faint">{x.name}</span>{x.t}</span></li>)}</ul></Dialog>;
}
