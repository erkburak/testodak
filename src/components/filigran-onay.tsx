"use client";
import Link from "next/link";
import { useState } from "react";
import { call, msg } from "@/lib/istemci";
import { Button, Note, toast } from "./ui";
export const UyariMetni = () => <><p>Filigran çoğu zaman yayınevinin ya da hazırlayanın hak işaretidir. Bu aracı yalnızca kendi hazırladığınız ya da kullanma izniniz olan sorularda kullanın.</p><p className="mt-1.5">İzinsiz içerikten doğan sorumluluk size aittir. Ayrıntılar <Link href="/kullanim-kosullari" target="_blank" className="underline underline-offset-4">kullanım koşullarındadır</Link>.</p></>;
/** Filigran silmeden önce bir kez gösterilen uyarı; onay hesaba kaydedilir. */
export function FiligranOnay({ on }: { on: () => void }) {
  const [busy, setBusy] = useState(false);
  return <Note t="uyari"><p className="font-semibold">Filigranı silmeden önce</p><div className="mt-1 text-ink"><UyariMetni /></div><Button s="s" className="mt-3" busy={busy} onClick={async () => { setBusy(true); try { await call("/api/hesap", "PATCH", { filigran_onay: true }); on(); } catch (e) { toast(msg(e), "kotu"); setBusy(false); } }}>Okudum, kabul ediyorum</Button></Note>;
}
/** Onaydan sonra aracın altında kalan kısa bilgi */
export const OnayBilgisi = () => <details className="mt-2 text-sm text-soft"><summary className="cursor-pointer">Filigran uyarısını kabul ettiniz.</summary><div className="mt-1.5 max-w-prose"><UyariMetni /></div></details>;
