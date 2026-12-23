import { LABELS, type QType } from "./soru";
export interface BookletItem { id: string; type: QType; answer: string; options: { label: string; body: string }[]; use_image: boolean; fixed: boolean; group_key: string | null; extra?: { eslestirme?: unknown[] } }
export interface BookletRow { question_id: string; option_order: string; answer: string }
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function shuffle<T>(a: T[], r: () => number) { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }
const POSITIONAL = /(hepsi|hiçbiri|yukarıdaki|yukarıdakilerin|yalnız [a-e]\b|\b[a-e] ve [a-e]\b|[a-e] şıkkı)/iu;
/** Şıklarının yeri değişirse anlamı bozulacak sorular olduğu gibi kalır. */
export const canShuffleOptions = (q: BookletItem) => q.type === "coktan_secmeli" && !q.use_image && q.options.length > 1 && !q.options.some((o) => POSITIONAL.test(o.body));
/**
 * Sabit sorular yerinde kalır; aynı gruptaki sorular bir arada ve kendi sırasında taşınır.
 * option_order[i], kitapçıkta i. şık olarak basılan orijinal şıkkın harfidir.
 */
export function makeBooklet(items: BookletItem[], seed: number, o: { questions: boolean; options: boolean }): BookletRow[] {
  const r = rng(seed); let order = items;
  if (o.questions) {
    const blocks: { q: BookletItem[]; fixed: boolean }[] = [];
    for (const q of items) { const last = blocks.at(-1); if (last && q.group_key && last.q[0].group_key === q.group_key) { last.q.push(q); last.fixed ||= q.fixed; } else blocks.push({ q: [q], fixed: q.fixed }); }
    // Sabit soruların mutlak sırası korunur: serbest bloklar, sabitler arasındaki boşluklara sığacak biçimde dağıtılır.
    const gaps: number[] = [0]; for (const b of blocks) if (b.fixed) gaps.push(0); else gaps[gaps.length - 1] += b.q.length;
    const free = blocks.filter((b) => !b.fixed); let best: BookletItem[][][] | null = null;
    for (let t = 0; t < 200 && !best; t++) {
      const left = [...gaps], bins: BookletItem[][][] = gaps.map(() => []); let ok = true;
      for (const b of shuffle(free, r).sort((x, y) => +(y.q.length > 1) - +(x.q.length > 1))) { const c = left.map((n, i) => (n >= b.q.length ? i : -1)).filter((i) => i >= 0); if (!c.length) { ok = false; break; } const w = c.flatMap((i) => Array(left[i]).fill(i) as number[]), k = w[Math.floor(r() * w.length)]; bins[k].push(b.q); left[k] -= b.q.length; }
      if (ok) best = bins.map((x) => shuffle(x, r));
    }
    if (best) { const out: BookletItem[] = []; let k = 0; out.push(...best[k++].flat()); for (const b of blocks) if (b.fixed) { out.push(...b.q); out.push(...best[k++].flat()); } order = out; }
  }
  return order.map((q) => {
    const labels = q.options.map((x) => x.label);
    if (!o.options || !canShuffleOptions(q)) return { question_id: q.id, option_order: labels.join(""), answer: q.answer };
    const s = shuffle(labels, r), i = s.indexOf(q.answer);
    return { question_id: q.id, option_order: s.join(""), answer: i < 0 ? "" : LABELS[i] };
  });
}
