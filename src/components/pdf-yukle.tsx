"use client";
import clsx from "clsx";
import { FileUp } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "./ui";
export function DropZone({ onFiles, busy, children, multiple, max = 10, className, alt, accept = "application/pdf,image/png,image/jpeg,image/webp" }: { onFiles: (f: File[]) => void; busy?: boolean; children: React.ReactNode; multiple?: boolean; max?: number; accept?: string; className?: string; /** Düğmenin altına gelen ek seçenek */ alt?: React.ReactNode }) {
  const [over, setOver] = useState(false), ref = useRef<HTMLInputElement>(null), take = (l: FileList | null) => { const f = [...(l ?? [])]; if (f.length && !busy) onFiles(multiple ? f.slice(0, max) : f.slice(0, 1)); };
  return <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }} className={clsx("cerceve flex flex-col items-center gap-3 rounded-sm px-5 py-9 text-center transition-colors", over ? "bg-blush" : "bg-white", className)} style={{ "--l": "26px" } as React.CSSProperties}>
    <FileUp className="size-8 text-pine" aria-hidden />{children}<Button busy={busy} onClick={() => ref.current?.click()}>{multiple ? "Dosyaları seç" : "Dosya seç"}</Button>{alt}<input ref={ref} type="file" hidden accept={accept} multiple={multiple} onChange={(e) => { take(e.target.files); e.target.value = ""; }} /></div>;
}
