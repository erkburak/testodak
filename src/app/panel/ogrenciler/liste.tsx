"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui";
import { NO_CLASS, who, yuzde } from "@/lib/rapor/hesap";
import type { Student } from "@/lib/rapor/veri";
const low = (s: string) => s.toLocaleLowerCase("tr");
export function StudentList({ rows }: { rows: Student[] }) {
  const [q, setQ] = useState(""), [c, setC] = useState(""), [n, setN] = useState(100), cls = useMemo(() => [...new Set(rows.map((r) => r.cls ?? NO_CLASS))], [rows]), l = rows.filter((r) => (!c || (r.cls ?? NO_CLASS) === c) && (!q.trim() || low(`${r.name ?? ""} ${r.no ?? ""}`).includes(low(q.trim()))));
  return <><div className="flex flex-wrap gap-3 p-4"><input type="search" aria-label="Ad ya da numara ara" placeholder="Ad ya da numara ara" className="alan max-w-xs" value={q} onChange={(e) => setQ(e.target.value)} />{cls.length > 1 && <select aria-label="Sınıf" className="alan w-auto" value={c} onChange={(e) => setC(e.target.value)}><option value="">Bütün sınıflar</option>{cls.map((x) => <option key={x}>{x}</option>)}</select>}<span className="self-center text-sm text-soft tabular-nums">{l.length} öğrenci</span></div>
    {l.length ? <div className="overflow-x-auto"><table className="tablo"><thead><tr><th>Öğrenci</th><th>Sınıf</th><th>Numara</th><th>Sınav</th><th>Ortalama</th></tr></thead><tbody>{l.slice(0, n).map((s) => <tr key={s.key}><td><Link href={`/panel/ogrenciler/${s.key}`} className="font-medium text-pine2 underline-offset-4 hover:underline">{who(s)}</Link></td><td>{s.cls ?? "-"}</td><td className="tabular-nums">{s.no ?? "-"}</td><td className="tabular-nums">{s.n}</td><td className="font-semibold tabular-nums">{yuzde(s.avg === null ? null : Math.round(s.avg))}</td></tr>)}</tbody></table></div> : <p className="px-5 pb-8 text-soft">Aramanıza uyan öğrenci yok.</p>}{l.length > n && <div className="p-4 text-center"><Button v="ikincil" onClick={() => setN(n + 200)}>Daha fazla göster</Button></div>}</>;
}
