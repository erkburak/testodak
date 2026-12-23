"use client";
import clsx from "clsx";
import { FileUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { call, msg, upload } from "@/lib/istemci";
import { Button, toast } from "./ui";
export function DropZone({ onFiles, busy, children, multiple, max = 10, accept = "application/pdf,image/png,image/jpeg,image/webp" }: { onFiles: (f: File[]) => void; busy?: boolean; children: React.ReactNode; multiple?: boolean; max?: number; accept?: string }) {
  const [over, setOver] = useState(false), ref = useRef<HTMLInputElement>(null), take = (l: FileList | null) => { const f = [...(l ?? [])]; if (f.length && !busy) onFiles(multiple ? f.slice(0, max) : f.slice(0, 1)); };
  return <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }} className={clsx("cerceve flex flex-col items-center gap-3 rounded-sm px-5 py-9 text-center transition-colors", over ? "bg-blush" : "bg-white")} style={{ "--l": "26px" } as React.CSSProperties}>
    <FileUp className="size-8 text-pine" aria-hidden />{children}<Button busy={busy} onClick={() => ref.current?.click()}>{multiple ? "Dosyaları seç" : "Dosya seç"}</Button><input ref={ref} type="file" hidden accept={accept} multiple={multiple} onChange={(e) => { take(e.target.files); e.target.value = ""; }} /></div>;
}
export function PdfUpload() {
  const [busy, setBusy] = useState(false), r = useRouter();
  const go = async (files: File[]) => { setBusy(true); let last = "", ok = 0; for (const f of files) try { last = (await call<{ id: string }>("/api/belgeler", "POST", { name: f.name.slice(0, 200), path: await upload(f) })).id; ok++; } catch (e) { toast(`${f.name}: ${msg(e)}`, "kotu"); } setBusy(false); if (ok === 1 && files.length === 1) r.push(`/panel/pdf/${last}`); else r.refresh(); };
  return <DropZone multiple busy={busy} onFiles={go}><div><p className="font-head text-lg font-semibold">Sınavı ya da soru fotoğrafını bırakın</p><p className="mt-1 text-[15px] text-soft">PDF, JPG, PNG veya WEBP. Dosya başına en fazla 25 MB.</p></div></DropZone>;
}
