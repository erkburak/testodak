import type { FormSpec, RowSpec } from "./form";
/** Form basılırken dondurulan soru. answer: A-E, D/Y, "*" (iptal, herkese doğru) ya da "" (anahtar girilmemiş). */
export interface OptItem { /** Soru kimliği; aynı sınavın online sonuçlarıyla birleştirmek için */ q?: string; k: RowSpec["k"]; n: number; answer: string; points: number; topic?: string | null; objective?: string | null }
/** order[kitapçık][sıra] = { i: soru, o: basılan şıkların orijinal harfleri } */
export interface OptLayout { digits: number; penalty: 0 | 3 | 4; items: OptItem[]; order: Record<string, { i: number; o: string }[]>; /** Kitapçıklarda soru türlerinin yeri farklıysa her kitapçığın kendi yaprağı olur */ split: boolean }
export interface ScanData { booklet: string; answers: string[] }
export type Got = "dogru" | "yanlis" | "bos" | "iptal" | "bekliyor" | "puan";
export interface OptResult { score: number; max: number; correct: number; wrong: number; blank: number; partial: number; pending: number; per: { i: number; got: Got; /** Orijinal şık harfi */ a: string }[] }
const round = (n: number) => Math.round(n * 100) / 100;
export const codesOf = (l: OptLayout) => Object.keys(l.order).filter(Boolean).sort();
const rowsOf = (l: OptLayout, c: string): RowSpec[] => l.order[c].map((r) => ({ k: l.items[r.i].k, n: l.items[r.i].n }));
/** Kitapçıklarda aynı sıradaki soru farklı türdeyse tek yaprak yetmez. */
export const needsSplit = (l: Pick<OptLayout, "items" | "order">) => { const c = Object.values(l.order); return c.some((o) => o.some((r, p) => l.items[r.i].k !== l.items[c[0][p].i].k)); };
export function sheets(l: OptLayout, kod: number): { spec: FormSpec; booklet: string }[] {
  const c = codesOf(l), mk = (i: number, booklets: string[], rows: RowSpec[]): FormSpec => ({ kod: kod * 4 + i, digits: l.digits, booklets, rows }); if (!c.length) return [{ spec: mk(0, [], rowsOf(l, "")), booklet: "" }];
  if (l.split) return c.map((x, i) => ({ spec: mk(i, [], rowsOf(l, x)), booklet: x }));
  const all = c.map((x) => rowsOf(l, x)); return [{ spec: mk(0, c, all[0].map((r, p) => ({ k: r.k, n: Math.max(...all.map((x) => x[p].n)) }))), booklet: "" }];
}
/** Belirsiz ("?") işaret puanlanmaz, bekler. Çift işaret ("*") yanlış sayılır. */
export function gradeScan(l: OptLayout, s: ScanData, manual: Record<string, number> = {}): OptResult {
  const r: OptResult = { score: 0, max: round(l.items.reduce((n, x) => n + x.points, 0)), correct: 0, wrong: 0, blank: 0, partial: 0, pending: 0, per: [] }, codes = codesOf(l), order = l.order[codes.length ? s.booklet : ""];
  if (!order) return { ...r, pending: l.items.length, per: l.items.map((_, i) => ({ i, got: "bekliyor", a: "" })) };
  order.forEach((o, p) => {
    const q = l.items[o.i], raw = s.answers[p] ?? "", add = (got: Got, a = "") => { r.per.push({ i: o.i, got, a }); };
    if (q.k === "yok") { const m = manual[o.i]; if (m === undefined) { r.pending++; add("bekliyor"); } else { r.score += Math.min(m, q.points); if (m >= q.points) r.correct++; else if (m > 0) r.partial++; else r.wrong++; add("puan"); } return; }
    const pos = "ABCDE".indexOf(raw), a = q.k === "harf" && pos >= 0 ? (o.o[pos] ?? raw) : raw;
    if (q.answer === "*") { r.score += q.points; r.correct++; add("iptal", a); } else if (raw === "?" || !q.answer) { r.pending++; add("bekliyor", a); } else if (!raw) { r.blank++; add("bos"); }
    else if (a === q.answer) { r.score += q.points; r.correct++; add("dogru", a); } else { r.wrong++; if (l.penalty) r.score -= q.points / l.penalty; add("yanlis", a); }
  });
  r.score = Math.max(0, round(r.score)); r.per.sort((x, y) => x.i - y.i); return r;
}
/** Öğretmenin bakması gereken noktalar; boşsa kâğıt kendiliğinden onaylanır. */
export function issues(l: OptLayout, s: ScanData & { number: string }): string[] {
  const e: string[] = []; if (!s.number) e.push("Numara işaretlenmemiş"); else if (s.number.includes("?")) e.push("Numara okunamadı");
  if (codesOf(l).length && !l.order[s.booklet]) e.push("Kitapçık belli değil"); const u = s.answers.filter((x) => x === "?").length, d = s.answers.filter((x) => x === "*").length;
  if (u) e.push(`${u} belirsiz işaret`); if (d) e.push(`${d} çift işaret`); return e;
}
/** Onay için çözülmesi zorunlu olanlar (çift işaret yanlış sayılarak onaylanabilir). */
export const blocking = (l: OptLayout, s: ScanData & { number: string }) => issues(l, s).filter((x) => !x.includes("çift"));
