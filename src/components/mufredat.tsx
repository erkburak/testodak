"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { call } from "@/lib/istemci";
import { GRADES } from "@/lib/soru";
import { Field } from "./ui";
export type SubjectRow = { grade: number; name: string };
const Ctx = createContext<SubjectRow[]>([]);
export const SubjectsProvider = Ctx.Provider;
export function useSubjects(grade: number | null) { const l = useContext(Ctx); return [...new Set(l.filter((s) => !grade || s.grade === grade).map((s) => s.name))]; }
export interface Meta { grade: number | null; subject: string | null; topic: string | null; subtopic: string | null; objective: string | null; objective_id: string | null }
type Topic = { id: string; name: string; subtopics: { name: string }[]; objectives: { id: string; code: string; text: string }[] };
export function GradeSubject<T extends { grade: number | null; subject: string | null }>({ v, on, required }: { v: T; on: (p: Partial<T>) => void; required?: boolean }) {
  const subjects = useSubjects(v.grade);
  return <><Field label="Sınıf"><select className="alan" value={v.grade ?? ""} required={required} onChange={(e) => on({ grade: +e.target.value || null } as Partial<T>)}><option value="">Seçin</option>{GRADES.map((g) => <option key={g} value={g}>{g}. sınıf</option>)}</select></Field>
    <Field label="Ders"><select className="alan" value={v.subject ?? ""} required={required} onChange={(e) => on({ subject: e.target.value || null } as Partial<T>)}><option value="">Seçin</option>{v.subject && !subjects.includes(v.subject) && <option>{v.subject}</option>}{subjects.map((s) => <option key={s}>{s}</option>)}</select></Field></>;
}
/** Konu ve kazanım serbest yazılabilir; müfredat yüklüyse öneri olarak listelenir. */
export function MetaFields({ v, on, required }: { v: Meta; on: (p: Partial<Meta>) => void; required?: boolean }) {
  const [t, setT] = useState<Topic[]>([]);
  useEffect(() => { if (!v.grade || !v.subject) { setT([]); return; } let on = true; call<{ topics: Topic[] }>(`/api/mufredat?sinif=${v.grade}&ders=${encodeURIComponent(v.subject)}`).then((r) => on && setT(r.topics), () => {}); return () => { on = false; }; }, [v.grade, v.subject]);
  const cur = t.find((x) => x.name === v.topic);
  return <><GradeSubject v={v} on={on} required={required} />
    <Field label="Konu"><input className="alan" list="konular" value={v.topic ?? ""} maxLength={200} onChange={(e) => on({ topic: e.target.value || null })} placeholder="Örn. Kesirlerle işlemler" /></Field><datalist id="konular">{t.map((x) => <option key={x.id} value={x.name} />)}</datalist>
    <Field label="Alt konu"><input className="alan" list="altkonular" value={v.subtopic ?? ""} maxLength={200} onChange={(e) => on({ subtopic: e.target.value || null })} placeholder="İsteğe bağlı" /></Field><datalist id="altkonular">{cur?.subtopics.map((x) => <option key={x.name} value={x.name} />)}</datalist>
    <Field label="Kazanım" className="sm:col-span-2">{cur?.objectives.length ? <select className="alan" value={v.objective_id ?? ""} onChange={(e) => { const o = cur.objectives.find((x) => x.id === e.target.value); on({ objective_id: o?.id ?? null, objective: o ? `${o.code} ${o.text}` : null }); }}><option value="">Seçin (isteğe bağlı)</option>{cur.objectives.map((o) => <option key={o.id} value={o.id}>{o.code} {o.text}</option>)}</select> : <input className="alan" value={v.objective ?? ""} maxLength={600} onChange={(e) => on({ objective: e.target.value || null, objective_id: null })} placeholder="İsteğe bağlı, kendi ifadenizle yazabilirsiniz" />}</Field></>;
}
