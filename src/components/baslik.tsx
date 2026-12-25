"use client";
import clsx from "clsx";
import { AArrowDown, AArrowUp, GripVertical, Plus, X } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { call, msg } from "@/lib/istemci";
import { alanlar, baslikAyar, resmiMetin, resmiYaz, yeniResmi, type BaslikAyar, type Kunye, type Resmi } from "@/lib/sinav";
import { Button, Field, IconButton, toast } from "./ui";
type S = BaslikAyar;
const TURLER = ["Çoktan Seçmeli Test", "Yazılı", "Klasik Yazılı", "Deneme", "Tarama", "Uygulama"];
type Alan = BaslikAyar["alanlar"] extends (infer A)[] | null ? A : never;
const ONERI = ["SINIF", "TARİH", "SÜRE", "DERS", "ÖĞRETMEN", "VELİ İMZASI"];
/** Kâğıttaki gibi ikişerli dizilen, sürüklenebilen öğrenci alanları. Enter yeni alan açar, boş alanda geri tuşu siler. */
function Alanlar({ f, on }: { f: Alan[]; on: (f: Alan[]) => void }) {
  const kok = useRef<HTMLDivElement>(null), sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })), odak = (n: number) => setTimeout(() => kok.current?.querySelectorAll<HTMLInputElement>("input")[n]?.focus(), 30);
  const ekle = (n: number, ad = "") => { if (f.length >= 200) { toast("Bir başlığa en çok 200 alan eklenebilir.", "kotu"); return; } on([...f.slice(0, n), { ad, en: 1 }, ...f.slice(n)]); if (!ad) odak(n); }, sil = (n: number, geri?: boolean) => { on(f.filter((_, i) => i !== n)); if (geri) odak(Math.max(0, n - 1)); }, buyuk = f.map((x) => x.ad.toLocaleUpperCase("tr"));
  return <div className="mt-3"><DndContext id="baslik-alan" sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => { if (over && active.id !== over.id) on(arrayMove(f, +active.id - 1, +over.id - 1)); }}><SortableContext items={f.map((_, i) => i + 1)} strategy={rectSortingStrategy}><div ref={kok} className="grid grid-cols-1 gap-x-3 gap-y-1 sm:grid-cols-[6fr_4fr]">{f.map((x, n) => <AlanSatiri key={n} n={n} ad={x.ad} yaz={(ad) => on(f.map((y, i) => (i === n ? { ...y, ad } : y)))} ekle={() => ekle(n + 1)} sil={(g) => sil(n, g)} />)}</div></SortableContext></DndContext>
    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3"><Button v="ikincil" s="s" onClick={() => ekle(f.length)}><Plus className="size-4" />Alan ekle</Button>{ONERI.filter((o) => !buyuk.some((b) => b.startsWith(o))).map((o) => <Button key={o} v="sade" s="s" onClick={() => ekle(f.length, o)}><Plus className="size-3.5" />{o}</Button>)}</div></div>;
}
function AlanSatiri({ n, ad, yaz, ekle, sil }: { n: number; ad: string; yaz: (s: string) => void; ekle: () => void; sil: (geri?: boolean) => void }) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: n + 1 });
  return <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={clsx("group flex min-w-0 items-center rounded border border-transparent focus-within:border-pine focus-within:bg-mint/40 hover:border-line2", isDragging && "z-10 border-pine bg-white shadow-pop")}><button type="button" aria-label={`${ad || "Boş"} alanını taşı`} className="grid h-9 w-6 shrink-0 cursor-grab touch-none place-items-center text-faint hover:text-ink" {...attributes} {...listeners}><GripVertical className="size-4" /></button><input aria-label={`${n + 1}. alanın adı`} maxLength={80} placeholder="Alan adı" value={ad} size={Math.max(4, ad.length || 8)} onChange={(e) => yaz(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); ekle(); } if (e.key === "Backspace" && !ad) { e.preventDefault(); sil(true); } }} style={{ fieldSizing: "content" } as React.CSSProperties} className="max-w-full min-w-0 bg-transparent py-1 text-[15px] font-bold placeholder:text-sm placeholder:font-normal placeholder:text-faint focus:outline-none" />{ad.trim() && !ad.includes(":") && <span aria-hidden className="font-bold">:</span>}<button type="button" aria-label={`${ad || "Boş"} alanını sil`} onClick={() => sil()} className="ml-auto grid size-9 shrink-0 place-items-center text-faint hover:text-rose"><X className="size-4" /></button></div>;
}
type P = { v: S; on: (p: Partial<BaslikAyar>) => void; k: Kunye };
const say = (m: number) => Array.from({ length: m }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}.</option>), parca = ({ v, on }: Pick<P, "v" | "on">) => { const r = v.resmi ?? yeniResmi(); return { r, elle: r.metin !== null, set: (p: Partial<Resmi>) => on({ resmi: { ...r, ...p } }) }; };
/** Başlığın her sınavda değişen bilgileri. Metin elle yazıldıysa kullanılmazlar. */
export function BaslikAna({ v, on }: Omit<P, "k">) {
  const { r, elle, set } = parca({ v, on });
  return <><Field label="Okul adı" className="col-span-2"><input className="alan" disabled={elle} maxLength={160} value={v.kurum} onChange={(e) => on({ kurum: e.target.value })} placeholder="Örn. Atatürk Ortaokulu" /></Field><Field label="Dönem"><select className="alan" disabled={elle} value={r.donem} onChange={(e) => set({ donem: +e.target.value })}>{say(2)}<option value={0}>Yazma</option></select></Field><Field label="Kaçıncı sınav"><select className="alan" disabled={elle} value={r.no} onChange={(e) => set({ no: +e.target.value })}>{say(10)}<option value={0}>Yazma</option></select></Field></>;
}
export function BaslikEk({ v, on, k }: P) {
  const { r, elle, set } = parca({ v, on }), noEnter = (e: React.KeyboardEvent) => { if (e.key === "Enter") e.preventDefault(); };
  return <><Field label="Sınav türü"><input className="alan" disabled={elle} list="sinav-turleri" maxLength={60} value={r.tur} onKeyDown={noEnter} onChange={(e) => set({ tur: e.target.value })} /></Field><datalist id="sinav-turleri">{TURLER.map((t) => <option key={t} value={t} />)}</datalist><Field label="Eğitim yılı"><input className="alan" disabled={elle} maxLength={20} value={r.yil} onKeyDown={noEnter} onChange={(e) => set({ yil: e.target.value })} /></Field><Field label="Şube"><input className="alan" disabled={elle} maxLength={40} value={r.sinif} onKeyDown={noEnter} onChange={(e) => set({ sinif: e.target.value })} placeholder={k.grade ? `${k.grade}/A` : "8/A"} /></Field><Field label="Sınavın sonuna yazı"><input className="alan" maxLength={300} value={v.kapanis} onKeyDown={noEnter} onChange={(e) => on({ kapanis: e.target.value })} placeholder="Örn. Başarılar dilerim." /></Field></>;
}
/** Kâğıdın kendisi gibi görünen kutu: başlık üstte, öğretmen adı sağ altta, yazıldığı yerde düzenlenir. */
export function KagitKutusu({ v, on, k, children }: P & { children?: React.ReactNode }) {
  const { r, elle, set } = parca({ v, on }), kutu = useRef<HTMLTextAreaElement>(null), imlec = useRef<number | null>(null), metin = resmiMetin(v, k);
  // Satır bölünürken boşluklar düzeltilir; imleç öğretmenin yazdığı yerde kalsın.
  useLayoutEffect(() => { if (imlec.current !== null && kutu.current) kutu.current.setSelectionRange(imlec.current, imlec.current); imlec.current = null; });
  return <div className="overflow-hidden rounded-xl border border-line2 bg-white"><div className="flex flex-wrap items-center gap-0.5 border-b border-line bg-paper px-2 py-1"><IconButton label="Başlığı küçült" disabled={r.boy <= 7} onClick={() => set({ boy: Math.max(7, r.boy - 1) })}><AArrowDown /></IconButton><span className="w-7 text-center text-sm text-soft tabular-nums" aria-label="Yazı boyutu">{r.boy}</span><IconButton label="Başlığı büyüt" disabled={r.boy >= 20} onClick={() => set({ boy: Math.min(20, r.boy + 1) })}><AArrowUp /></IconButton><span id="baslik-ipucu" className="px-2 text-sm text-soft">{elle ? "Metin elle düzenlendi" : "Değiştirmek için üstüne yazın"}</span>{!elle && r.kir.length > 0 && <Button v="sade" s="s" onClick={() => set({ kir: [] })}>Satırları birleştir</Button>}{elle && <Button v="sade" s="s" onClick={() => set({ metin: null, kir: [] })}>Otomatik başlığa dön</Button>}</div>
    <div className="px-4 py-5 text-ink sm:px-8"><textarea ref={kutu} aria-label="Başlık metni" aria-describedby="baslik-ipucu" rows={Math.max(2, metin.split("\n").length)} maxLength={1000} value={metin} onChange={(e) => { const y = resmiYaz(v, k, e.target.value, e.target.selectionStart); imlec.current = y.imlec; set(y.p); }} style={{ fontSize: Math.max(12, r.boy * 1.3), fieldSizing: "content" } as React.CSSProperties} className="block w-full resize-none rounded border border-transparent bg-transparent text-center leading-snug font-bold hover:border-line2 focus:border-pine focus:bg-mint/40 focus:outline-none" />
      <Alanlar f={alanlar(v)} on={(alanlar) => on({ alanlar })} />{children}
      <div className="mt-5 text-right">{v.kapanis.trim() && <p className="text-[15px]">{v.kapanis}</p>}<input aria-label="Öğretmen adı" title="Kâğıdın sağ altında basılır" maxLength={120} placeholder="Öğretmen adı" value={v.imza ? v.ogretmen : ""} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} onChange={(e) => on({ ogretmen: e.target.value, imza: !!e.target.value.trim() })} className="w-64 max-w-full rounded border border-dashed border-line2 bg-transparent px-2 py-1 text-right text-[15px] font-bold placeholder:font-normal placeholder:text-faint hover:border-pine focus:border-solid focus:border-pine focus:bg-mint/40 focus:outline-none" /></div></div></div>;
}
export function BaslikKaydet({ v }: Pick<P, "v">) {
  const [busy, setBusy] = useState(false);
  const save = async () => { setBusy(true); try { await call("/api/hesap", "PATCH", { exam_defaults: baslikAyar.parse({ ...v, alanlar: alanlar(v), resmi: { ...(v.resmi ?? yeniResmi()), sinif: "" } }) }); toast("Sonraki sınavlarınız bu başlıkla açılacak."); } catch (e) { toast(msg(e), "kotu"); } finally { setBusy(false); } };
  return <Button v="ikincil" s="s" busy={busy} onClick={save}>Bu başlığı varsayılan yap</Button>;
}
/** Başlık, kâğıtta göründüğü yerde yazılarak düzenlenir. */
export function HeaderEditor(p: P) { return <div className="space-y-4"><div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><BaslikAna {...p} /><BaslikEk {...p} /></div><KagitKutusu {...p} /><BaslikKaydet v={p.v} /></div>; }
