"use client";
/* PDF sayfaları tek işçide çözülür. Üstünden hızla geçilen sayfalar sıraya girerse bakılan sayfa beklerdi; bu yüzden
   her seferinde ekrana en yakın sayfa seçilir, arka plan işleri ise yalnızca öğretmen beklemiyorken yürür. */
interface Is { uzaklik: () => number; calis: () => Promise<unknown> }
const bekleyen = new Set<Is>(), ES = 2;
let suren = 0, sonKaydirma = 0, acil = 0;
export const kaydirildi = () => { sonKaydirma = performance.now(); };
function ilerle() {
  while (suren < ES && bekleyen.size) {
    let sec: Is | null = null, en = Infinity; for (const x of bekleyen) { const u = x.uzaklik(); if (!sec || u < en) { sec = x; en = u; } } const is = sec!;
    bekleyen.delete(is); suren++; void is.calis().catch(() => {}).finally(() => { suren--; ilerle(); });
  }
}
/** Görünen sayfanın çizimini sıraya koyar; dönen işlev, başlamamış işi sıradan çıkarır. */
export function sirala(uzaklik: () => number, calis: () => Promise<unknown>): () => void { const x = { uzaklik, calis }; bekleyen.add(x); ilerle(); return () => { bekleyen.delete(x); }; }
/** Öğretmenin beklediği iş (kırpma) sürerken arka plan hazırlığı durur, işlemci ona kalır. */
export async function aceleyle<T>(fn: () => Promise<T>): Promise<T> { acil++; try { return await fn(); } finally { acil--; } }
const bekle = () => new Promise((r) => setTimeout(r, 80));
/** Öğretmen kaydırmıyor, kırpmıyor ve bekleyen sayfa yokken döner. */
export async function bosta() { while (acil || suren || bekleyen.size || performance.now() - sonKaydirma < 600) await bekle(); }
/** Kaydırma durunca döner. */
export async function durunca() { while (performance.now() - sonKaydirma < 250) await bekle(); }
