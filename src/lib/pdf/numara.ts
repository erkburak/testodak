import type { PageData, Region } from "./types";
export interface NumBox { x: number; y: number; w: number; h: number }
/** Sunucudaki ve tarayıcıdaki tuvalin ortak yüzü */
interface Pixels { width: number; height: number; getContext(k: "2d"): { getImageData(x: number, y: number, w: number, h: number): { data: Uint8ClampedArray } } | null }
/** Kırpılmış görselde soru numarasını kaplayan kutu (0-1 oranı). Emin olunamazsa null. */
export function numberBox(crop: Pixels, page: Pick<PageData, "words">, region: Omit<Region, "page">, scale: number, number: number): NumBox | null {
  const re = new RegExp(`^(?:soru\\s*)?${number}\\s*[.)\\-–:]*`, "iu");
  const w = page.words.filter((k) => re.test(k.text.trim()) && !/^\d+[.,]\d/.test(k.text.trim()) && k.box.y >= region.y - 4 && k.box.y < region.y + 42 && k.box.x >= region.x - 4 && k.box.x < region.x + 36).sort((a, b) => +/^\d+$/.test(a.text.trim()) - +/^\d+$/.test(b.text.trim()) || a.box.x - b.box.x)[0];
  // Numara, sorunun en solundaki öğedir; kesrin payı gibi içerideki bir sayı numara sanılıp üstüne yazılmamalı.
  if (!w || page.words.some((k) => k !== w && k.text.trim() && k.box.x + k.box.w <= w.box.x + 1 && k.box.x >= region.x - 4 && Math.abs(k.box.y + k.box.h / 2 - w.box.y - w.box.h / 2) < Math.max(k.box.h, w.box.h))) return null;
  const t = w.text.trim(), m = t.match(re)![0].trimEnd(), est = w.box.w * (m.length / t.length) * scale, alone = m.length === t.length;
  const x0 = Math.max(0, Math.floor((w.box.x - region.x) * scale) - 3), y0 = Math.max(0, Math.floor((w.box.y - region.y) * scale) - 2), h = Math.min(crop.height - y0, Math.ceil(w.box.h * scale * 1.12) + 4), W = Math.min(crop.width - x0, Math.ceil(est * 2.2 + w.box.h * scale));
  if (W < 4 || h < 4) return null;
  const px = crop.getContext("2d")!.getImageData(x0, y0, W, h).data, ink = Array.from({ length: W }, (_, x) => { for (let y = 0; y < h; y++) { const i = (y * W + x) * 4; if (px[i] + px[i + 1] + px[i + 2] < 480) return true; } return false; });
  // Numaranın bittiği yer: tahmine en yakın, harf aralığından geniş ilk boşluk.
  const min = Math.max(3, w.box.h * scale * 0.13); let end = 0, run = 0, seen = false;
  for (let x = 0; x < W; x++) { if (ink[x]) { if (seen && run >= min && x - run >= est * 0.6) { end = x - run + Math.floor(run / 2); break; } seen = true; run = 0; } else run++; }
  if (!end) { if (!alone && !(run >= min)) return null; end = W - Math.max(0, run - 2); }
  if (!seen || end > est * 2 + 6) return null;
  // Ayrı yazılmış nokta: numaranın hemen sağında, yalnızca alt yarıda duran küçük leke.
  if (!/[.)\-–:]$/.test(m) || end < est) { const H = w.box.h * scale; let a = end; while (a < W && !ink[a]) a++; let b = a; while (b < W && ink[b]) b++; const low = (() => { for (let x = a; x < b; x++) for (let y = 0; y < h * 0.5; y++) { const i = (y * W + x) * 4; if (px[i] + px[i + 1] + px[i + 2] < 480) return false; } return true; })(); if (b > a && a - end < H * 0.4 && b - a < H * 0.35 && low) end = Math.min(W, b + 2); }
  return { x: x0 / crop.width, y: y0 / crop.height, w: end / crop.width, h: h / crop.height };
}
