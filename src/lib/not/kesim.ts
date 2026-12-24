import type { InkGrid } from "../pdf/types";
import { CELL } from "../pdf/ink";
/** Parçanın bir uçtan bir uca boş olan satır araları (yüksekliğin 0–1 oranı). */
export function satirBosluklari(ink: InkGrid): number[] {
  const { cols, rows, data } = ink, out: number[] = []; let bos = 0, once = false;
  for (let y = 0; y < rows; y++) { let dolu = false; for (let x = 0; x < cols && !dolu; x++) dolu = !!data[y * cols + x]; if (!dolu) { bos++; continue; } if (once && bos * CELL >= 2) out.push(+((y - bos / 2) / rows).toFixed(4)); once = true; bos = 0; }
  return out.slice(0, 300);
}
/** Numara taşıyan parça gerçekten soru mu? "1. Hücre zarı" gibi numaralı konu başlığı soru sayılmaz. */
export const soruMu = (metin: string) => !metin.trim() || /\?/.test(metin) || /(^|\s)A\s?[).][\s\S]*\sB\s?[).]/.test(metin) || /(bulunuz|hesaplayınız|yazınız|açıklayınız|gösteriniz|işaretleyiniz|eşleştiriniz|doldurunuz|çözünüz|belirtiniz|tamamlayınız|karşılaştırınız|sıralayınız)/iu.test(metin);
/** Sayfadaki satır sonlarını kaldırır; şık, madde ve paragraf başları korunur. */
export function satirlariBirlestir(s: string): string {
  const out: string[] = []; for (const h of s.split("\n")) { const l = h.trim(); if (!l) continue; const o = out.at(-1); if (o === undefined || /[.?!:;]$/.test(o) || /^([A-E]\s?[).]|[•\-–*]|\d{1,2}[.)]|[IVX]+\.)\s*/.test(l) || o.length < 25) out.push(l); else out[out.length - 1] = /\p{L}-$/u.test(o) ? o.slice(0, -1) + l : `${o} ${l}`; }
  return out.join("\n");
}
