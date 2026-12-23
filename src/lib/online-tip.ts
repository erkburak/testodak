import { makeBooklet } from "./booklet";
import { plain } from "./markup";
import { LABELS, type Extra, type QType } from "./soru";
/** Yayın anında dondurulan soru. Doğru cevap içerir: öğrenciye asla olduğu gibi gönderilmez. */
export interface OnlineQ { id: string; type: QType; body: string; options: { label: string; body: string }[]; answer: string; explanation: string; extra: Extra; use_image: boolean; images: { i: number; w: number; h: number; num?: { x: number; y: number; w: number; h: number } }[]; points: number; fixed: boolean; group_key: string | null; topic: string | null; objective: string | null }
export interface StudentQ { id: string; type: QType; body: string; options: { v: string; body: string }[]; tablo?: string[][]; grafik?: Extra["grafik"]; sol?: string[]; sag?: string[]; images: OnlineQ["images"]; points: number }
export interface Result { score: number; max: number; correct: number; wrong: number; blank: number; partial: number; pending: number }
export const SHOW = { yok: "Sonuç gösterme", puan: "Bitirince puanını göster", cevaplar: "Puanı hemen, doğru cevapları sınav kapanınca göster" } as const;
export type Show = keyof typeof SHOW;
export const GRACE = 60;
export type Phase = "bekliyor" | "acik" | "kapali";
export interface Window { status: string; starts_at: Date | string | null; ends_at: Date | string | null; duration_min: number | null }
export const phase = (o: Window, now = Date.now()): Phase => o.status !== "yayinda" || (o.ends_at && +new Date(o.ends_at) <= now) ? "kapali" : o.starts_at && +new Date(o.starts_at) > now ? "bekliyor" : "acik";
/** Öğrencinin son anı: kendi süresi ile sınavın bitişinden hangisi önceyse. */
export function deadline(o: Window, started: Date | string): number | null {
  const l = [o.duration_min ? +new Date(started) + o.duration_min * 60000 : null, o.ends_at ? +new Date(o.ends_at) : null].filter((x): x is number => x !== null); return l.length ? Math.min(...l) : null;
}
const round = (n: number) => Math.round(n * 100) / 100;
export const norm = (s: string) => plain(s).normalize("NFC").toLocaleLowerCase("tr").replace(/\s+/g, " ").trim().replace(/[.;!]+$/, "").trim();
export const pairs = (s: string | null | undefined): (string | null)[] => { try { const a = JSON.parse(s ?? ""); return Array.isArray(a) ? a.map((x) => (typeof x === "string" ? x : null)) : []; } catch { return []; } };
const matching = (q: OnlineQ) => q.type === "eslestirme" && !!q.extra.eslestirme?.length;
export const isBlank = (q: OnlineQ, a: string | null | undefined) => (matching(q) ? !pairs(a).some(Boolean) : !a?.trim());
/** Puanı döndürür; öğretmenin bakması gerekiyorsa null. Emin olunmayan yazılı cevap yanlış sayılmaz. */
export function gradeAnswer(q: OnlineQ, a: string | null | undefined): number | null {
  if (isBlank(q, a)) return 0;
  if (matching(q)) { const p = pairs(a), e = q.extra.eslestirme!; return round((q.points * e.filter((x, i) => p[i] != null && norm(p[i]!) === norm(x.sag)).length) / e.length); }
  if (q.type === "coktan_secmeli" || q.type === "dogru_yanlis") return a === q.answer ? q.points : 0;
  if ((q.type === "kisa_cevap" || q.type === "bosluk_doldurma") && q.answer.trim() && norm(a!) === norm(q.answer)) return q.points;
  return null;
}
export function gradeAll(qs: OnlineQ[], ans: Map<string, { answer: string | null; score: number | null; manual: boolean }>): { result: Result; scores: Map<string, number | null> } {
  const r: Result = { score: 0, max: 0, correct: 0, wrong: 0, blank: 0, partial: 0, pending: 0 }, scores = new Map<string, number | null>();
  for (const q of qs) {
    const a = ans.get(q.id), s = a?.manual ? a.score : gradeAnswer(q, a?.answer); scores.set(q.id, s); r.max += q.points;
    if (s === null) r.pending++; else { r.score += s; if (!a?.manual && isBlank(q, a?.answer)) r.blank++; else if (s >= q.points) r.correct++; else if (s > 0) r.partial++; else r.wrong++; }
  }
  r.score = round(r.score); r.max = round(r.max); return { result: r, scores };
}
/** Görselle sorulan testte şık metinleri görseldedir; yalnızca harfler sunulur. */
export function choices(q: OnlineQ, grade: number | null): string[] {
  if (q.options.length > 1) return q.options.map((o) => o.label);
  return LABELS.slice(0, Math.max(grade && grade <= 8 ? 4 : 5, LABELS.indexOf(q.answer as "A") + 1));
}
export function studentView(qs: OnlineQ[], seed: number, o: { questions: boolean; options: boolean; grade: number | null }): StudentQ[] {
  const m = new Map(qs.map((q) => [q.id, q]));
  return makeBooklet(qs, seed, o).map((r) => {
    const q = m.get(r.question_id)!, base = { id: q.id, type: q.type, body: q.use_image ? "" : q.body, images: q.images, points: q.points };
    const extra = q.use_image ? {} : { tablo: q.extra.tablo, grafik: q.extra.grafik };
    if (q.type === "coktan_secmeli") return { ...base, ...extra, options: q.use_image || q.options.length < 2 ? choices(q, o.grade).map((v) => ({ v, body: "" })) : [...r.option_order].map((v) => ({ v, body: q.options.find((x) => x.label === v)!.body })) };
    // Sağ sütun alfabetik sırada gider: ne doğru sıra ne de tohum öğrenciye bilgi verir.
    if (matching(q)) return { ...base, ...extra, options: [], sol: q.extra.eslestirme!.map((x) => x.sol), sag: [...new Set(q.extra.eslestirme!.map((x) => x.sag))].sort((a, b) => a.localeCompare(b, "tr")) };
    return { ...base, ...extra, options: q.type === "dogru_yanlis" ? [{ v: "Doğru", body: "Doğru" }, { v: "Yanlış", body: "Yanlış" }] : [] };
  });
}
export const validAnswer = (q: OnlineQ, a: string, grade: number | null) => q.type === "coktan_secmeli" ? choices(q, grade).includes(a) : q.type === "dogru_yanlis" ? a === "Doğru" || a === "Yanlış" : true;
