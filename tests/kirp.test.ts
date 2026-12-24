import { expect, it } from "vitest";
import { asiliNumara, fotoMurekkep, kenarCizgisi, ustCizgi } from "@/lib/kirp/belge";
import { CELL, dropIsolated, tightBox } from "@/lib/pdf/ink";
import type { InkGrid } from "@/lib/pdf/types";
const izgara = (w: number, h: number): InkGrid => ({ cols: w / CELL, rows: h / CELL, data: new Uint8Array((w / CELL) * (h / CELL)) });
const doldur = (g: InkGrid, x: number, y: number, w: number, h: number) => { for (let j = y / CELL; j < (y + h) / CELL; j++) g.data.fill(2, j * g.cols + x / CELL, j * g.cols + (x + w) / CELL); };
const kutu = (g: InkGrid) => tightBox(g, { x: 0, y: 0, w: g.cols * CELL, h: g.rows * CELL })!;
it("kenardaki sütun çizgisi atılır, soru metni kalır", () => {
  const g = izgara(240, 200); for (let y = 20; y < 150; y += 12) doldur(g, 20, y, 180, 7); doldur(g, 210, 0, 2, 200);
  const t = kenarCizgisi(g, kutu(g))!; expect(t.x + t.w).toBe(200); expect(t.y).toBe(20);
});
it("tablonun kenar çizgisi korunur", () => {
  const g = izgara(240, 200); for (const y of [20, 60, 100, 140]) doldur(g, 20, y, 181, 1); doldur(g, 20, 20, 1, 121); doldur(g, 200, 20, 1, 121);
  expect(kenarCizgisi(g, kutu(g))).toEqual({ x: 20, y: 20, w: 181, h: 121 });
});
it("gölgeli telefon fotoğrafında boşluk atılır", () => {
  const w = 600, h = 400, px = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const yazi = x >= 150 && x < 450 && y >= 120 && y < 280 && y % 16 < 8 && x % 10 < 6, v = (235 - (x / w) * 120 + ((x * 7 + y * 13) % 9)) * (yazi ? 0.3 : 1), i = (y * w + x) * 4; px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 255; }
  const g = fotoMurekkep(px, w, h, 300, 200); dropIsolated(g); const t = kutu(g); expect(t.x).toBeCloseTo(75, 0); expect(t.y).toBeGreaterThan(58); expect(t.x + t.w).toBeLessThan(226); expect(t.y + t.h).toBeLessThan(141);
});
it("metinsiz görselde soldaki soru numarası bulunur, girintisiz metinde uydurulmaz", () => {
  const g = izgara(240, 200); doldur(g, 20, 20, 5, 8); doldur(g, 26, 26, 2, 2); for (let y = 20; y < 150; y += 14) doldur(g, 36, y, 170, 8);
  expect(asiliNumara(g, kutu(g))).toEqual({ x: 20, y: 20, w: 8, h: 8 });
  const d = izgara(240, 200); doldur(d, 20, 20, 8, 8); doldur(d, 34, 20, 170, 8); for (let y = 34; y < 150; y += 14) doldur(d, 20, y, 180, 8); expect(asiliNumara(d, kutu(d))).toBeNull();
});
it("seçimin tepesine giren ayırıcı çizgi atılır, tablo ve metin korunur", () => {
  const g = izgara(240, 200); doldur(g, 10, 6, 220, 1); for (let y = 20; y < 100; y += 12) doldur(g, 20, y, 180, 7); expect(ustCizgi(g, kutu(g))).toEqual({ x: 20, y: 20, w: 180, h: 79 });
  const t = izgara(240, 200); for (const y of [20, 60, 100]) doldur(t, 20, y, 181, 1); doldur(t, 20, 20, 1, 81); doldur(t, 200, 20, 1, 81); expect(ustCizgi(t, kutu(t))).toEqual({ x: 20, y: 20, w: 181, h: 81 });
  const m = izgara(240, 200); for (let y = 20; y < 60; y += 12) doldur(m, 20, y, 180, 7); expect(ustCizgi(m, kutu(m))!.y).toBe(20);
  const e = izgara(240, 200); doldur(e, 20, 0, 110, 2); for (let y = 20; y < 60; y += 12) doldur(e, 20, y, 180, 7); expect(ustCizgi(e, kutu(e))!.y).toBe(20);
});
