"use client";
import { ciz, type Belge } from "./belge";
import { bosta } from "./sira";
/* Her sayfanın küçük görseli önceden hazırlanır: kaydırma çubuğu hızla çekilince beyaz sayfa yerine sayfanın kendisi görünür. */
const EN = 220, ENCOK = 800;
interface Depo { url: (string | undefined)[]; dinle: Map<number, () => void>; yer: number; kapali: boolean }
const depolar = new WeakMap<Belge["file"], Depo>();
const depo = (b: Belge) => { let d = depolar.get(b.file); if (!d || d.kapali) { d = { url: [], dinle: new Map(), yer: 0, kapali: false }; depolar.set(b.file, d); void hazirla(b, d); } return d; };
async function koy(d: Depo, i: number, c: HTMLCanvasElement) { const x = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.6)); c.width = 0; if (!x || d.kapali || d.url[i]) return; d.url[i] = URL.createObjectURL(x); d.dinle.get(i)?.(); }
/** Bakılan sayfadan başlayıp iki yana doğru, yalnızca boş zamanda ilerler. */
async function hazirla(b: Belge, d: Depo) {
  if (!b.pdf || b.pages.length < 4) return; const n = Math.min(b.pages.length, ENCOK), dendi = new Set<number>(); await new Promise((r) => setTimeout(r, 600));
  while (!d.kapali && dendi.size < n) { await bosta(true); if (d.kapali) return; let i = -1; for (let u = 0; u < b.pages.length && i < 0; u++) for (const k of [d.yer + u, d.yer - u]) if (k >= 0 && k < n && !dendi.has(k)) { i = k; break; } if (i < 0) return;
    dendi.add(i); if (d.url[i]) continue; const { w, h } = b.pages[i]; try { const r = ciz(b, i + 1, { x: 0, y: 0, w, h }, EN / w); await r.done; await koy(d, i, r.canvas); (await b.pdf.getPage(i + 1)).cleanup(); } catch { if (d.kapali) return; } await new Promise((r) => setTimeout(r)); }
}
export const onizleme = (b: Belge, no: number) => depo(b).url[no - 1];
export function onizlemeDinle(b: Belge, no: number, f: () => void) { const d = depo(b); d.dinle.set(no - 1, f); return () => { if (d.dinle.get(no - 1) === f) d.dinle.delete(no - 1); }; }
/** Tam çizilen sayfanın küçüğü ayrıca üretilmez, buradan alınır. */
export function onizlemeKoy(b: Belge, no: number, c: HTMLCanvasElement) { const d = depo(b); if (!b.pdf || d.url[no - 1]) return; const k = document.createElement("canvas"); k.width = EN; k.height = Math.max(1, Math.round((c.height * EN) / c.width)); const g = k.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, k.width, k.height); void koy(d, no - 1, k); }
export const onizlemeYer = (b: Belge, no: number) => { depo(b).yer = no - 1; };
export function onizlemeKapat(b: Belge) { const d = depolar.get(b.file); if (!d) return; d.kapali = true; d.url.forEach((u) => u && URL.revokeObjectURL(u)); depolar.delete(b.file); }
