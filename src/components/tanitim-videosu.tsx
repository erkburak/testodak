"use client";
import { Play } from "lucide-react";
import { useRef, useState } from "react";
/** Kullanım videosu: yalnızca oynatılınca indirilir, sesi yoktur. */
export function TanitimVideosu() {
  const ref = useRef<HTMLVideoElement>(null), [basladi, setBasladi] = useState(false);
  return <div className="relative overflow-hidden rounded-2xl border border-line bg-white shadow-pop">
    <video ref={ref} className="block aspect-video w-full" width={1920} height={1080} poster="/video/kullanim.webp" preload="none" muted playsInline controls={basladi} onPlay={() => setBasladi(true)} aria-label="Sınav kâğıdı hazırlama videosu: PDF açılır, sorular işaretlenir, filigran silinir ve kâğıdın başlığı düzenlenir."><source src="/video/kullanim.mp4" type="video/mp4" />Tarayıcınız videoyu oynatamıyor.</video>
    {!basladi && <button type="button" onClick={() => { setBasladi(true); void ref.current?.play().catch(() => {}); ref.current?.focus(); }} className="group absolute inset-0 grid cursor-pointer place-items-center bg-ink/15 transition-colors hover:bg-ink/25"><span className="flex items-center gap-3 rounded-full bg-pine py-3 pr-6 pl-5 font-medium text-white shadow-pop transition-transform group-hover:scale-105 sm:py-4 sm:pr-8 sm:pl-6 sm:text-lg"><Play className="size-5 fill-current sm:size-6" aria-hidden />Videoyu izle</span></button>}
  </div>;
}
