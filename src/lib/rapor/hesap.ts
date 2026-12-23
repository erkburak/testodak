/** Online ve optik sonuçları ortak biçimde özetler. Saf hesap: veritabanına dokunmaz. */
export interface RItem { id: string; label: string; topic: string | null; objective: string | null; points: number; answer: string; /** Şık harfleri; yazılı sorularda boş */ options: string[] }
/** r: alınan puanın oranı (0-1); null ise öğretmen henüz puanlamamış */
export interface Per { r: number | null; a: string; blank: boolean }
export interface RRow { id: string; src: "online" | "optik"; source: string; title: string; name: string | null; no: string | null; cls: string | null; score: number; max: number; correct: number; wrong: number; blank: number; partial: number; pending: number; at: string; per: Record<string, Per> }
export interface Group { name: string; pct: number | null; items: number }
export interface ItemStat extends RItem { n: number; of: number; right: number; blank: number; pending: number; pct: number | null; dist: Record<string, number> }
export interface Report { rows: (RRow & { key: string; pct: number | null; rank: number | null })[]; items: ItemStat[]; topics: Group[]; objectives: Group[]; classes: { name: string; n: number; pct: number }[]; bins: { label: string; n: number }[]; avg: number | null; median: number | null; best: number | null; worst: number | null; graded: number; waiting: number; repeated: number }
export const NO_TOPIC = "Konusu belirtilmemiş", NO_CLASS = "Sınıfı belirtilmemiş";
const low = (s: string) => s.normalize("NFC").toLocaleLowerCase("tr").replace(/\s+/g, " ").trim(), r1 = (n: number) => Math.round(n * 10) / 10, mean = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
/** "6a", "6 / A" ve "6-A" aynı sınıftır. */
export const className = (c: string | null) => { const s = (c ?? "").normalize("NFC").trim().toLocaleUpperCase("tr").replace(/\s+/g, " "), m = s.match(/^(\d{1,2})\s*[-/.\s]?\s*([A-ZÇĞİÖŞÜ])$/); return m ? `${m[1]}-${m[2]}` : s || null; };
/** Aynı numara aynı öğrencidir; o numarayla farklı adlar yazılmışsa karıştırılmaz, ayrı tutulur. */
export function studentKeys(rows: Pick<RRow, "id" | "name" | "no" | "cls">[]): Map<string, string> {
  const no = (r: { no: string | null }) => low(r.no ?? "").replace(/^0+(?=\d)/, ""), names = new Map<string, Set<string>>(); for (const r of rows) if (no(r)) { const s = names.get(no(r)) ?? new Set(); if (r.name) s.add(low(r.name)); names.set(no(r), s); }
  return new Map(rows.map((r) => { const n = no(r); return [r.id, n ? (names.get(n)!.size > 1 ? `n:${n}|${low(r.name ?? "")}` : `n:${n}`) : r.name ? `a:${low(r.name)}|${low(className(r.cls) ?? "")}` : `x:${r.id}`]; }));
}
export const pct = (r: Pick<RRow, "score" | "max" | "pending">) => (r.pending || !(r.max > 0) ? null : r1((r.score / r.max) * 100));
function groups(rows: RRow[], items: RItem[], of: (i: RItem) => string | null, none: string | null): Group[] {
  const g = new Map<string, { e: number; p: number; ids: Set<string> }>(); for (const i of items) { const k = of(i)?.trim() || none; if (!k) continue; const x = g.get(k) ?? { e: 0, p: 0, ids: new Set() }; x.ids.add(i.id); for (const r of rows) { const v = r.per[i.id]; if (v && v.r !== null) { x.e += v.r * i.points; x.p += i.points; } } g.set(k, x); }
  return [...g].map(([name, x]) => ({ name, pct: x.p ? r1((x.e / x.p) * 100) : null, items: x.ids.size })).sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101) || a.name.localeCompare(b.name, "tr"));
}
const BINS = [[0, 50, "0-49"], [50, 60, "50-59"], [60, 70, "60-69"], [70, 85, "70-84"], [85, 101, "85-100"]] as const;
export function build(all: RRow[], items: RItem[], cls?: string | null): Report {
  const keys = studentKeys(all), rows = all.map((r) => ({ ...r, cls: className(r.cls), key: keys.get(r.id)!, pct: pct(r) })).filter((r) => !cls || (r.cls ?? NO_CLASS) === cls), ok = rows.filter((r) => r.pct !== null).map((r) => r.pct!).sort((a, b) => a - b), m = ok.length >> 1;
  const byClass = new Map<string, number[]>(); for (const r of rows) if (r.pct !== null) byClass.set(r.cls ?? NO_CLASS, [...(byClass.get(r.cls ?? NO_CLASS) ?? []), r.pct]); const seen = new Set(rows.map((r) => r.key));
  return {
    rows: rows.map((r) => ({ ...r, rank: r.pct === null ? null : 1 + ok.filter((x) => x > r.pct!).length })).sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1) || (a.name ?? "").localeCompare(b.name ?? "", "tr")),
    items: items.map((i, k) => { const p = rows.map((r) => r.per[i.id]).filter(Boolean), g = p.filter((x) => x.r !== null), dist: Record<string, number> = {}; for (const x of p) if (i.options.length && x.a) dist[x.a] = (dist[x.a] ?? 0) + 1; return { ...i, n: k + 1, of: g.length, right: g.filter((x) => x.r! >= 1).length, blank: g.filter((x) => x.blank).length, pending: p.length - g.length, pct: g.length ? r1(mean(g.map((x) => x.r!))! * 100) : null, dist }; }),
    topics: groups(rows, items, (i) => i.topic, NO_TOPIC), objectives: groups(rows, items, (i) => i.objective, null),
    classes: [...byClass].map(([name, l]) => ({ name, n: l.length, pct: r1(mean(l)!) })).sort((a, b) => a.name.localeCompare(b.name, "tr", { numeric: true })),
    bins: BINS.map(([a, b, label]) => ({ label, n: ok.filter((x) => Math.round(x) >= a && Math.round(x) < b).length })),
    avg: ok.length ? r1(mean(ok)!) : null, median: ok.length ? r1(ok.length % 2 ? ok[m] : (ok[m - 1] + ok[m]) / 2) : null, best: ok.at(-1) ?? null, worst: ok[0] ?? null, graded: ok.length, waiting: rows.length - ok.length, repeated: rows.length - seen.size,
  };
}
export const topicsOf = (rows: RRow[], items: RItem[]) => groups(rows, items, (i) => i.topic, NO_TOPIC);
export const objectivesOf = (rows: RRow[], items: RItem[]) => groups(rows, items, (i) => i.objective, null);
export const yuzde = (n: number | null) => (n === null ? "-" : `%${n.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`);
export const who = (r: { name: string | null; no: string | null }) => r.name || (r.no ? `${r.no} numaralı öğrenci` : "Adsız öğrenci");
