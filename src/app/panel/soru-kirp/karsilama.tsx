"use client";
import clsx from "clsx";
import { Columns2, Columns3, FilePen, RectangleVertical } from "lucide-react";
import Link from "next/link";
import { BaslikAna } from "@/components/baslik";
import { btn } from "@/components/btn";
import { GradeSubject } from "@/components/mufredat";
import { DropZone } from "@/components/pdf-yukle";
import { Button, Field } from "@/components/ui";
import type { KagitAyar } from "@/lib/taslak";
export interface TurProps { klasik: boolean; onTur: (klasik: boolean) => void; sik: number; onSik: (n: number) => void }
export function TurSec({ klasik, onTur, sik, onSik }: TurProps) {
  return <><div role="radiogroup" aria-label="Sınav türü" className="flex flex-1 gap-1 rounded-xl bg-ink/[0.06] p-1">{([[false, "Test"], [true, "Klasik"]] as const).map(([v, t]) => <button key={t} type="button" role="radio" aria-checked={klasik === v} onClick={() => onTur(v)} className={clsx("min-h-9 flex-1 rounded-lg px-3 text-sm font-medium", klasik === v ? "bg-white shadow-card" : "text-soft")}>{t}</button>)}</div>{!klasik && <select aria-label="Şık sayısı" className="alan !w-28" value={sik} onChange={(e) => onSik(+e.target.value)}>{[3, 4, 5].map((n) => <option key={n} value={n}>{n} şıklı</option>)}</select>}</>;
}
export function SutunSec({ sutun, on }: { sutun: number; on: (n: number) => void }) {
  return <div role="radiogroup" aria-label="Sütun sayısı" className="flex w-full gap-1 rounded-xl bg-ink/[0.06] p-1">{([[1, "Tek sütun", RectangleVertical], [2, "İki sütun", Columns2], [3, "Üç sütun", Columns3]] as const).map(([n, t, I]) => <button key={n} type="button" role="radio" aria-checked={sutun === n} onClick={() => on(n)} className={clsx("flex min-h-9 flex-1 items-center justify-center gap-1 rounded-lg px-1 text-[13px] font-medium whitespace-nowrap", sutun === n ? "bg-white text-pine2 shadow-card" : "text-soft")}><I aria-hidden className="size-4 shrink-0" />{t}</button>)}</div>;
}
/** Panelin açılış ekranı: sınav bilgileri yanda, dosya alanı ortada. Buradaki seçimler kâğıt oluşturulurken hazır gelir. */
export function Karsilama({ ayar, onAyar, hazir, durum, taslak, accept, onFiles, ...tur }: TurProps & { ayar: KagitAyar; onAyar: (p: Partial<KagitAyar>) => void; /** Kayıtlı çalışma okundu */ hazir: boolean; /** Süren işin adı */ durum: string; taslak: number; accept: string; onFiles: (f: File[]) => void }) {
  const bas = ayar.bas, on = (p: Partial<KagitAyar["bas"]>) => onAyar({ bas: { ...bas, ...p } }), elle = bas.resmi && bas.resmi.metin !== null;
  return <><h1 className="mb-4 text-xl font-semibold sm:text-2xl">Sınav kağıdı hazırla</h1><div className="grid gap-4 lg:min-h-[calc(100dvh-14rem)] lg:grid-cols-[300px_minmax(0,1fr)]">
    <section aria-label="Sınav bilgileri" className={clsx("kart self-start p-4 max-lg:order-2", !hazir && "invisible")}><div className="mb-4 flex flex-wrap gap-2"><TurSec {...tur} /><SutunSec sutun={ayar.sutun} on={(sutun) => onAyar({ sutun })} /></div>
      <div className="grid grid-cols-2 gap-3"><BaslikAna v={bas} on={on} /><GradeSubject v={ayar} on={onAyar} /><Field label="Öğretmen adı" className="col-span-2"><input className="alan" maxLength={120} value={bas.imza ? bas.ogretmen : ""} onChange={(e) => on({ ogretmen: e.target.value, imza: !!e.target.value.trim() })} /></Field></div>
      {elle && <p className="mt-3 text-sm text-soft">Başlığı elle yazmıştınız. <Button v="sade" s="s" onClick={() => on({ resmi: { ...bas.resmi!, metin: null, kir: [] } })}>Otomatik başlığa dön</Button></p>}</section>
    {durum || !hazir ? <div className="kart grid min-h-72 place-items-center text-soft" aria-live="polite">{durum || "Açılıyor"}</div> : <DropZone multiple max={50} accept={accept} onFiles={onFiles} className="min-h-72 justify-center" alt={taslak > 0 && <Link href="/panel/sinavlar" className={btn("sade")}><FilePen className="size-4" />Taslaktan devam et</Link>}><p className="font-head text-lg font-semibold sm:text-xl">PDF ya da fotoğrafları buraya bırakın</p></DropZone>}</div></>;
}
