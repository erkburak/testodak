"use client";
import { SHOW, type Show } from "@/lib/online-tip";
import { Field } from "./ui";
export interface WinForm { start: string; end: string; duration: string; show: Show }
/** Tarih alanları cihazın saat diliminden bağımsız olarak Türkiye saatidir. */
export const toLocal = (s: string | null) => (s ? new Date(+new Date(s) + 3 * 3600000).toISOString().slice(0, 16) : "");
export const toWindow = (f: WinForm) => ({ starts_at: f.start ? `${f.start}:00+03:00` : null, ends_at: f.end ? `${f.end}:00+03:00` : null, duration_min: +f.duration || null, show_result: f.show });
export function WindowFields({ v, on }: { v: WinForm; on: (p: Partial<WinForm>) => void }) {
  return <div className="grid gap-4 sm:grid-cols-2"><Field label="Başlangıç" hint="Boşsa hemen açılır"><input type="datetime-local" className="alan" value={v.start} onChange={(e) => on({ start: e.target.value })} /></Field><Field label="Bitiş" hint="Boşsa siz kapatana kadar açık kalır"><input type="datetime-local" className="alan" value={v.end} onChange={(e) => on({ end: e.target.value })} /></Field>
    <Field label="Öğrenci süresi (dk)" hint="Öğrenci başlayınca işler, bitiş saatini aşamaz"><input type="number" min={1} max={600} className="alan" value={v.duration} placeholder="Sınırsız" onChange={(e) => on({ duration: e.target.value })} /></Field><Field label="Öğrenci ne görsün?"><select className="alan" value={v.show} onChange={(e) => on({ show: e.target.value as Show })}>{Object.entries(SHOW).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field></div>;
}
