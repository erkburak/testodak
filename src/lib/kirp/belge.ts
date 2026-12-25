"use client";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { buildInk, CELL, dropIsolated, tightBox } from "../pdf/ink";
import { numberBox, type NumBox } from "../pdf/numara";
import { buildLines } from "../pdf/segment";
import type { Box, InkGrid, Word } from "../pdf/types";
import { onizlemeKapat } from "./onizleme";
import { aceleyle, bosta } from "./sira";
/** Kaydedilen görselin baskı çözünürlüğü; PDF çıktısı da bu değeri esas alır. */
export const K = 220 / 72; const PAD = 4;
export interface Belge { id: string; name: string; file: File; pages: { w: number; h: number }[]; pdf?: PDFDocumentProxy; bmp?: ImageBitmap }
/** Sayfaların çoğunda aynı yerde duran filigran, sütun çizgisi ve üst bant: 1 soluk, 2 koyu */
interface Sablon { w: number; h: number; cols: number; rows: number; data: Uint8Array }
export interface Kirpim { blob: Blob; w: number; h: number; num: NumBox | null; body: string; box: Box; /** Sayfa süsü henüz bulunmadan kırpıldı */ erken?: boolean }
/** Dosya sunucuya gitmeden, doğrudan tarayıcıda açılır. */
export async function belgeAc(file: File, id: string = crypto.randomUUID()): Promise<Belge> {
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs"); pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs"; let pdf: PDFDocumentProxy;
    try { pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), wasmUrl: "/pdfjs/wasm/", cMapUrl: "/pdfjs/cmaps/", cMapPacked: true, standardFontDataUrl: "/pdfjs/standard_fonts/", iccUrl: "/pdfjs/iccs/", verbosity: 0 }).promise; }
    catch (e) { throw new Error((e as Error).name === "PasswordException" ? "PDF parola korumalı. Parolasını kaldırıp yeniden seçin." : "PDF açılamadı. Dosya bozuk olabilir."); }
    const v = (await pdf.getPage(1)).getViewport({ scale: 1 }); return { id, name: file.name, file, pdf, pages: Array.from({ length: pdf.numPages }, () => ({ w: v.width, h: v.height })) };
  }
  let bmp: ImageBitmap; try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { throw new Error("Görsel açılamadı. JPG, PNG, WEBP ya da PDF seçin."); }
  return { id, name: file.name, file, bmp, pages: [{ w: 595, h: (bmp.height * 595) / bmp.width }] };
}
/** Farklı boyuttaki sayfaların ölçüsünü sonradan tamamlar; ilk sayfa bunu beklemez. */
export async function olculer(b: Belge) { if (!b.pdf) return b.pages; const l: { w: number; h: number }[] = []; for (let i = 0; i < b.pages.length; i += 12) { await bosta(); l.push(...await Promise.all(b.pages.slice(i, i + 12).map(async (_, k) => { const v = (await b.pdf!.getPage(i + k + 1)).getViewport({ scale: 1 }); return { w: v.width, h: v.height }; }))); } return l; }
export function belgeKapat(b: Belge) { onizlemeKapat(b); void b.pdf?.loadingTask.destroy(); b.bmp?.close(); }
/** Sayfanın bir bölümünü (pt) verilen ölçekte çizer. */
export function ciz(b: Belge, no: number, box: Box, scale: number, c: HTMLCanvasElement = document.createElement("canvas")): { canvas: HTMLCanvasElement; done: Promise<void>; cancel: () => void } {
  c.width = Math.max(1, Math.round(box.w * scale)); c.height = Math.max(1, Math.round(box.h * scale)); const g = c.getContext("2d", { willReadFrequently: false })!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  if (b.bmp) { const k = b.bmp.width / 595; g.imageSmoothingQuality = "high"; g.drawImage(b.bmp, box.x * k, box.y * k, box.w * k, box.h * k, 0, 0, c.width, c.height); return { canvas: c, done: Promise.resolve(), cancel() {} }; }
  let task: { promise: Promise<void>; cancel: () => void } | null = null, off = false;
  // "display": sayfanın çözülmüş hâli bellekte kalır, aynı sayfa ikinci kez çok daha hızlı çizilir. "print": sekme arka plandayken de çizer.
  const done = (async () => { const p = await b.pdf!.getPage(no); if (off) return; task = p.render({ canvas: c, viewport: p.getViewport({ scale, offsetX: -box.x * scale, offsetY: -box.y * scale }), intent: document.hidden ? "print" : "display" }); await task.promise; })();
  return { canvas: c, done, cancel() { off = true; task?.cancel(); } };
}
/** Ekranda çizili duran sayfalar. Seçimin sınırı bunlardan bulunur; sayfa yeniden çizilmez. */
const ekran = new WeakMap<object, Map<number, { c: HTMLCanvasElement; ink?: InkGrid; renk?: Set<number> | null }>>(), ekranda = (b: Belge) => ekran.get((b.pdf ?? b.bmp)!);
export function ekranKoy(b: Belge, no: number, c: HTMLCanvasElement | null) { const m = ekranda(b) ?? new Map(); ekran.set((b.pdf ?? b.bmp)!, m); if (c) m.set(no, { c }); else m.delete(no); }
/** Öğretmen sayfanın üstüne gelince çağrılır; bıraktığı anda her şey hazır olur. */
export function ekranOku(b: Belge, no: number) {
  const e = ekranda(b)?.get(no); if (!e?.c.width) return null; if (e.ink) return e; const { w, h } = b.pages[no - 1], W = Math.round(w * 2), H = Math.round(h * 2), c = document.createElement("canvas"); c.width = W; c.height = H;
  // Ekrandaki sayfa küçükse her hücreye bir nokta düşmez; önce ölçülen sayfalarla aynı ölçeğe getirilir.
  const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(e.c, 0, 0, W, H); const px = g.getImageData(0, 0, W, H).data; c.width = 0; e.ink = b.bmp ? fotoMurekkep(px, W, H, w, h) : buildInk(px, W, H, w, h); if (b.pdf) e.renk = renkBul(e.ink); return e;
}
const baskilar = new WeakMap<PDFDocumentProxy, { no: number; is: Promise<HTMLCanvasElement | null> }[]>();
/** Üstünde çalışılan sayfayı baskı çözünürlüğünde hazır tutar; o sayfadaki kırpımlar yeniden çizim beklemez. Bellek için yalnızca son iki sayfa durur. */
export function baskiHazirla(b: Belge, no: number) {
  const { w, h } = b.pages[no - 1]; if (!b.pdf || w * h * K * K > 14e6) return; void kelimeler(b, no); const l = baskilar.get(b.pdf) ?? []; baskilar.set(b.pdf, l); if (l.some((x) => x.no === no)) return;
  const r = ciz(b, no, { x: 0, y: 0, w, h }, K); l.push({ no, is: aceleyle(() => r.done).then(() => r.canvas, () => null) }); while (l.length > 2) l.shift();
}
/** Hazır tutulan sayfadan bölüm keser; sayfa hazır değilse yalnızca o bölümü çizer. */
async function bolum(b: Belge, no: number, sel: Box, scale: number) {
  const s = scale === K && b.pdf ? await baskilar.get(b.pdf)?.find((x) => x.no === no)?.is : null; if (!s) { const r = ciz(b, no, sel, scale); await r.done; return r.canvas; }
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(sel.w * K)); c.height = Math.max(1, Math.round(sel.h * K)); const g = c.getContext("2d", { willReadFrequently: true })!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(s, -Math.round(sel.x * K), -Math.round(sel.y * K)); return c;
}
/** Başka sayfadan alınan örneğin çözülmüş görselleri bellekte tutulmaz. */
const sablonHazir = (b: Belge, no: number) => (b.pdf && onbellek.get(b.pdf)?.get(`yuz${no % 2}`)?.son) as Sablon | null | undefined;
const birak = async (b: Belge, no: number) => { if (!ekranda(b)?.has(no)) (await b.pdf!.getPage(no)).cleanup(); };
async function sayfaMurekkep(b: Belge, no: number) { const v = (await b.pdf!.getPage(no)).getViewport({ scale: 1 }), r = ciz(b, no, { x: 0, y: 0, w: v.width, h: v.height }, 2); await r.done; const { width: W, height: H } = r.canvas, ink = buildInk(r.canvas.getContext("2d")!.getImageData(0, 0, W, H).data, W, H, v.width, v.height); r.canvas.width = 0; await birak(b, no); return { w: v.width, h: v.height, ink }; }
const onbellek = new WeakMap<PDFDocumentProxy, Map<string, { is: Promise<unknown>; son?: unknown }>>();
function birKez<T>(b: Belge, k: string, fn: () => Promise<T | null>): Promise<T | null> { const m = onbellek.get(b.pdf!) ?? new Map<string, { is: Promise<unknown>; son?: unknown }>(); onbellek.set(b.pdf!, m); if (!m.has(k)) { const y: { is: Promise<unknown>; son?: unknown } = { is: fn().catch(() => null).then((x) => (y.son = x)) }; m.set(k, y); } return m.get(k)!.is as Promise<T | null>; }
/** Aynı yüzdeki (tek ya da çift) sayfaları karşılaştırıp şablonu bulur; kitapçıklarda iki yüzün düzeni farklıdır. */
export function sablonBul(b: Belge, no: number): Promise<Sablon | null> {
  if (!b.pdf || b.pages.length < 10) return Promise.resolve(null);
  return birKez(b, `yuz${no % 2}`, async () => {
    // Kapak ve son sayfa farklı olabilir; örnekler aradan alınır.
    const all = b.pages.map((_, i) => i + 1).filter((n) => n % 2 === no % 2 && n > 2 && n < b.pages.length), N = Math.min(6, all.length); let t: Sablon | null = null, any = new Uint8Array(), strong = new Uint8Array(), n = 0;
    for (let i = 0; i < N; i++) { await bosta(); const p = await sayfaMurekkep(b, all[Math.floor(((i + 0.5) * all.length) / N)]), d = p.ink.data; if (!t) { t = { w: p.w, h: p.h, cols: p.ink.cols, rows: p.ink.rows, data: new Uint8Array(d.length) }; any = new Uint8Array(d.length); strong = new Uint8Array(d.length); } if (d.length !== any.length) continue; for (let k = 0; k < d.length; k++) if (d[k]) { any[k]++; if (d[k] === 2) strong[k]++; } n++; await new Promise((x) => setTimeout(x)); }
    if (!t || n < 4) return null; const lim = Math.ceil(n * 0.75); for (let k = 0; k < any.length; k++) t.data[k] = strong[k] >= lim ? 2 : any[k] >= lim ? 1 : 0; return t;
  });
}
/** Sayfanın büyük bölümüne yayılan soluk renkler (renkli filigran). Gri tonlar ince çizgi olabileceğinden sayılmaz. */
function renkBul(ink: InkGrid): Set<number> | null {
  const m = new Map<number, { n: number; x0: number; x1: number; y0: number; y1: number }>();
  for (let y = 0; y < ink.rows; y++) for (let x = 0; x < ink.cols; x++) { const v = ink.data[y * ink.cols + x]; if (v < 64) continue; const c = v & 63; if (c >> 4 === (c & 3) && ((c >> 2) & 3) === (c & 3)) continue; const e = m.get(c); if (!e) m.set(c, { n: 1, x0: x, x1: x, y0: y, y1: y }); else { e.n++; if (x < e.x0) e.x0 = x; if (x > e.x1) e.x1 = x; e.y1 = y; } }
  const big = [...m].filter(([, e]) => e.n > ink.data.length * 0.02 && e.x1 - e.x0 > ink.cols * 0.5 && e.y1 - e.y0 > ink.rows * 0.4); return big.length ? new Set(big.map(([c]) => c)) : null;
}
const solukRenkler = async (b: Belge, no: number) => { const e = ekranOku(b, no); return e?.renk !== undefined ? e.renk : birKez(b, `renk${no}`, async () => renkBul((await sayfaMurekkep(b, no)).ink)); };
/** Şablonu seçilen alanın maskesinden siler; üzerine basılmış koyu yazıya dokunmaz. */
function sablonSil(ink: InkGrid, sel: Box, t: Sablon) {
  const ox = sel.x / CELL, oy = sel.y / CELL, R = 2;
  for (let y = 0; y < ink.rows; y++) for (let x = 0; x < ink.cols; x++) { const i = y * ink.cols + x, v = ink.data[i]; if (!v) continue; const cx = Math.round(x + ox), cy = Math.round(y + oy); let m = 0; for (let a = -R; a <= R && m < 2; a++) for (let c = -R; c <= R; c++) { const Y = cy + a, X = cx + c; if (Y < 0 || X < 0 || Y >= t.rows || X >= t.cols) continue; const q = t.data[Y * t.cols + X]; if (q === 2 && Math.abs(a) < 2 && Math.abs(c) < 2) { m = 2; break; } if (q) m = Math.max(m, 1); } if (m === 2 || (m === 1 && v !== 2)) ink.data[i] = 0; }
}
/** Fotoğrafta ışık her yerde aynı değildir; zemin küçük bölgeler hâlinde ayrı ayrı kestirilir. */
function zemin(px: Uint8ClampedArray, w: number, h: number) {
  const B = Math.max(16, Math.round(w / 24)), bw = Math.ceil(w / B), bh = Math.ceil(h / B), hist = new Uint32Array(bw * bh * 32), bg = new Float32Array(bw * bh);
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4; hist[(((y / B) | 0) * bw + ((x / B) | 0)) * 32 + ((px[i] * 3 + px[i + 1] * 6 + px[i + 2]) / 10 >> 3)]++; }
  for (let k = 0; k < bw * bh; k++) { let t = 0, s = 0; for (let j = 0; j < 32; j++) t += hist[k * 32 + j]; for (let j = 31; j >= 0; j--) { s += hist[k * 32 + j]; if (s >= t * 0.25) { bg[k] = j * 8 + 4; break; } } }
  // Koyu şeklin tamamen kapladığı bölge zemin sanılmasın.
  const med = [...bg].sort((x, y) => x - y)[bg.length >> 1]; for (let k = 0; k < bg.length; k++) if (bg[k] < med * 0.6) bg[k] = med; return { B, bw, bh, bg };
}
/** Gölgeyi ve gri zemini beyaza çeker; baskıda kâğıt gri çıkmaz. */
export function beyazlat(px: Uint8ClampedArray, w: number, h: number) {
  const { B, bw, bh, bg } = zemin(px, w, h);
  for (let y = 0; y < h; y++) { const fy = Math.max(0, Math.min(bh - 1, y / B - 0.5)), j = Math.min(bh - 1, fy | 0), j1 = Math.min(bh - 1, j + 1), ty = fy - j; for (let x = 0; x < w; x++) { const fx = Math.max(0, Math.min(bw - 1, x / B - 0.5)), i = Math.min(bw - 1, fx | 0), i1 = Math.min(bw - 1, i + 1), tx = fx - i, z = (bg[j * bw + i] * (1 - tx) + bg[j * bw + i1] * tx) * (1 - ty) + (bg[j1 * bw + i] * (1 - tx) + bg[j1 * bw + i1] * tx) * ty, g = 255 / (z * 0.93), p = (y * w + x) * 4; px[p] *= g; px[p + 1] *= g; px[p + 2] *= g; } }
}
export function fotoMurekkep(px: Uint8ClampedArray, w: number, h: number, wPt: number, hPt: number): InkGrid {
  const { B, bw, bg } = zemin(px, w, h);
  const cols = Math.ceil(wPt / CELL), rows = Math.ceil(hPt / CELL), n = new Uint16Array(cols * rows), data = new Uint8Array(cols * rows), per = (w / cols) * (h / rows);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if ((px[i] * 3 + px[i + 1] * 6 + px[i + 2]) / 10 < bg[((y / B) | 0) * bw + ((x / B) | 0)] * 0.7) n[Math.min(rows - 1, ((y * rows) / h) | 0) * cols + Math.min(cols - 1, ((x * cols) / w) | 0)]++; }
  for (let i = 0; i < n.length; i++) if (n[i] >= Math.max(1, per * 0.3)) data[i] = 2;
  return { cols, rows, data };
}
const kelimeler = async (b: Belge, no: number) => (b.pdf && (await birKez(b, `metin${no}`, () => kelimeOku(b, no)))) || [];
async function kelimeOku(b: Belge, no: number): Promise<Word[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs"), p = await b.pdf!.getPage(no), vp = p.getViewport({ scale: 1 }), out: Word[] = [];
  for (const it of (await p.getTextContent()).items) { if (!("str" in it) || !it.str.trim()) continue; const m = pdfjs.Util.transform(vp.transform, it.transform), h = Math.hypot(m[2], m[3]) || it.height || 10; if (Math.abs(m[1]) > Math.abs(m[0]) * 0.2) continue; out.push({ text: it.str, box: { x: m[4], y: m[5] - h * 0.8, w: it.width, h } }); }
  return out;
}
/* toBlob, Chrome'da tarayıcının boş kalmasını bekler ve soruyu bir iki saniye geciktirir; soru boyundaki görsel o yüzden hemen çevrilir. */
const hemen = (c: HTMLCanvasElement, t: string, q?: number) => { const s = atob(c.toDataURL(t, q).split(",")[1] ?? ""), d = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) d[i] = s.charCodeAt(i); return d.length ? new Blob([d], { type: t }) : null; };
export const kodla = async (c: HTMLCanvasElement) => { const b = (t: string, q?: number) => c.width * c.height < 6e6 ? hemen(c, t, q) : new Promise<Blob | null>((r) => c.toBlob(r, t, q)); let x = await b("image/png"); if (x && x.size > 900_000) x = (await b("image/jpeg", 0.9)) ?? x; if (!x) throw new Error("Görüntü hazırlanamadı."); return x; };
/** Seçime kenardan giren sütun çizgisini atar: içerikten boşlukla ayrılmış, dar ve kesintisiz dikey çizgi. Tablo kenarı yatay çizgilerle bağlı olduğundan etkilenmez. */
export function kenarCizgisi(ink: InkGrid, t: Box): Box | null {
  const { cols, data } = ink, y0 = Math.round(t.y / CELL), y1 = Math.round((t.y + t.h) / CELL), x0 = Math.round(t.x / CELL), x1 = Math.round((t.x + t.w) / CELL), max = 12 / CELL, need = (y1 - y0) * 0.3; if (x1 - x0 < max * 4) return t;
  for (const dir of [1, -1]) {
    const at = (i: number) => (dir > 0 ? x0 + i : x1 - 1 - i), bos = (x: number) => { for (let y = y0; y < y1; y++) if (data[y * cols + x]) return false; return true; }; let n = 0, run = 0, line = false;
    while (n < max && !bos(at(n))) { run = 0; for (let y = y0; y < y1 && !line; y++) { run = data[y * cols + at(n)] ? run + 1 : 0; if (run >= need && run * CELL > 40) line = true; } n++; }
    if (line && n < max && bos(at(n + 1))) for (let i = 0; i < n; i++) for (let y = y0; y < y1; y++) data[y * cols + at(i)] = 0;
  }
  return tightBox(ink, t);
}
/** Seçimin tepesine giren ayırıcı çizgiyi atar: bütün genişliği kaplayan, ince ve altı boş. Tablonun üst kenarı dikey çizgilere bağlı olduğundan etkilenmez. */
export function ustCizgi(ink: InkGrid, t: Box): Box | null {
  const { cols, data } = ink, y0 = Math.round(t.y / CELL), y1 = Math.round((t.y + t.h) / CELL), x0 = Math.round(t.x / CELL), x1 = Math.round((t.x + t.w) / CELL), max = Math.floor(5 / CELL); let n = 0;
  const dolu = (y: number) => { for (let x = x0; x < x1; x++) if (data[y * cols + x]) return true; return false; }; while (n <= max && y0 + n < y1 && dolu(y0 + n)) n++;
  if (n > max || (y1 - y0 - n) * CELL < 8) return t; let k = 0; for (let x = x0; x < x1; x++) for (let y = y0; y < y0 + n; y++) if (data[y * cols + x]) { k++; break; }
  if (k < (x1 - x0) * (t.y <= 1.5 ? 0.4 : 0.93)) return t; // seçimin kestiği eğik çizgiden geriye bir bölümü kalır
  for (let y = y0; y < y0 + n; y++) data.fill(0, y * cols + x0, y * cols + x1); return tightBox(ink, t);
}
/** Metni okunamayan görüntüde soru numarası: solda tek başına duran, altı boş, metinden boşlukla ayrılmış küçük yazı. */
export function asiliNumara(ink: InkGrid, t: Box): Box | null {
  const { cols, data } = ink, y0 = Math.round(t.y / CELL), y1 = Math.round((t.y + t.h) / CELL), x0 = Math.round(t.x / CELL), x1 = Math.round((t.x + t.w) / CELL), lim = Math.min(x1, x0 + 34 / CELL); let end = 0, blank = 0;
  // Nokta ile rakam arasındaki dar aralık sayılmasın diye en az 3,5 pt boşluk aranır.
  for (let x = x0; x < lim; x++) { let any = false; for (let y = y0; y < y1 && !any; y++) any = !!data[y * cols + x]; if (any) { blank = 0; end = x + 1; } else if (++blank * CELL >= 3.5) break; }
  if (blank * CELL < 3.5 || (x1 - end) * CELL < 60) return null; const b = tightBox(ink, { x: t.x, y: t.y, w: (end - x0) * CELL, h: t.h });
  return b && b.w >= 3 && b.w <= 26 && b.h >= 4 && b.h <= 16 && b.y - t.y < 40 && t.h > b.h * 1.8 ? b : null;
}
const kenarda = (ink: InkGrid, t: Box) => { const k = kenarCizgisi(ink, t); return k && ustCizgi(ink, k); };
/** Filigranı ve sayfa süsünü maskeden siler; geriye yalnızca onlar kalıyorsa maske olduğu gibi bırakılır. */
function temizle(b: Belge, no: number, ink: InkGrid, sel: Box, tpl: Sablon | null, renk: Set<number> | null) {
  const page = b.pages[no - 1], full = ink.data.slice(); if (tpl && Math.abs(tpl.w - page.w) + Math.abs(tpl.h - page.h) < 1) sablonSil(ink, sel, tpl);
  // Filigranın kenar pikselleri komşu tonlara düşer; onun rengine bitişik soluk hücreler de sayılmaz.
  if (renk) { const D = ink.data, C = ink.cols, hit = new Uint8Array(D.length); for (let i = 0; i < D.length; i++) if (D[i] >= 64 && renk.has(D[i] & 63)) hit[i] = 1; for (let i = 0; i < D.length; i++) if (hit[i] || (D[i] >= 64 && (hit[i - 1] || hit[i + 1] || hit[i - C] || hit[i + C]))) D[i] = 0; }
  if (!ink.data.some(Boolean)) ink.data = full;
}
const payli = (sel: Box, t: Box): Box => { const x = Math.max(0, t.x - PAD), y = Math.max(0, t.y - PAD); return { x: sel.x + x, y: sel.y + y, w: Math.min(sel.w, t.x + t.w + PAD) - x, h: Math.min(sel.h, t.y + t.h + PAD) - y }; };
/** Seçimin gerçek sınırını ekrandaki sayfadan anında bulur; baskı kalitesindeki kırpım arkadan hazırlanır. */
export function hizliKutu(b: Belge, no: number, sel: Box): Box | null {
  const e = ekranOku(b, no); if (!e) return null; const P = e.ink!, x0 = Math.floor(sel.x / CELL), y0 = Math.floor(sel.y / CELL), cols = Math.min(P.cols, Math.ceil((sel.x + sel.w) / CELL)) - x0, rows = Math.min(P.rows, Math.ceil((sel.y + sel.h) / CELL)) - y0; if (cols < 1 || rows < 1) return null;
  const ink: InkGrid = { cols, rows, data: new Uint8Array(cols * rows) }, s = { x: x0 * CELL, y: y0 * CELL, w: cols * CELL, h: rows * CELL }; for (let y = 0; y < rows; y++) ink.data.set(P.data.subarray((y0 + y) * P.cols + x0, (y0 + y) * P.cols + x0 + cols), y * cols);
  if (b.pdf) temizle(b, no, ink, s, sablonHazir(b, no) ?? null, e.renk ?? null);
  dropIsolated(ink); const t0 = tightBox(ink, { x: 0, y: 0, w: s.w, h: s.h }), t = t0 && kenarda(ink, t0); return t && t.w >= 4 && t.h >= 4 ? payli(s, t) : null;
}
/** Seçilen alanı baskı çözünürlüğünde çizer, çevresindeki boşluğu atar. Alanda içerik yoksa null döner. kesin: sınır zaten hesaplanmıştır, olduğu gibi kesilir. */
export async function kirp(b: Belge, no: number, sel: Box, kesin = false): Promise<Kirpim | null> {
  // Fotoğrafın kendi çözünürlüğü korunur; çok büyükse sınırlanır.
  const scale = b.bmp ? Math.min(b.bmp.width / 595, 2 * K, 5000 / Math.max(sel.w, sel.h)) : K, tpl = sablonHazir(b, no), erken = !kesin && tpl === undefined && b.pages.length >= 10;
  const [renk, words, kaynak] = await aceleyle(() => Promise.all([b.pdf && !kesin ? solukRenkler(b, no) : null, kelimeler(b, no), bolum(b, no, sel, scale)]));
  const { width: W, height: H } = kaynak, px = kaynak.getContext("2d")!.getImageData(0, 0, W, H).data, ink = b.bmp ? fotoMurekkep(px, W, H, sel.w, sel.h) : buildInk(px, W, H, sel.w, sel.h);
  if (b.pdf && !kesin) temizle(b, no, ink, sel, tpl ?? null, renk);
  if (!kesin) dropIsolated(ink); const t0 = kesin ? { x: 0, y: 0, w: sel.w, h: sel.h } : tightBox(ink, { x: 0, y: 0, w: sel.w, h: sel.h }), t = kesin ? t0 : t0 && kenarda(ink, t0); if (!t || t.w < 4 || t.h < 4) return null;
  const box = payli(sel, t), x0 = box.x - sel.x, y0 = box.y - sel.y;
  const c = document.createElement("canvas"); c.width = Math.round(box.w * scale); c.height = Math.round(box.h * scale); const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); if (b.bmp) { const im = new ImageData(px, W, H); beyazlat(im.data, W, H); kaynak.getContext("2d")!.putImageData(im, 0, 0); }
  g.drawImage(kaynak, -Math.round(x0 * scale), -Math.round(y0 * scale));
  const own = words.filter((k) => { const cx = k.box.x + k.box.w / 2, cy = k.box.y + k.box.h / 2; return cx > box.x && cx < box.x + box.w && cy > box.y && cy < box.y + box.h; }), raw = buildLines(own).map((l) => l.text).join("\n"), ok = !/[\uE000-\uF8FF\uFFFD]/.test(raw), m = ok ? raw.match(/^\s*(?:soru\s*)?(\d{1,3})\s*[.)\-–:]/iu) : null;
  const asili = (n: Box | null): NumBox | null => { if (!n) return null; /* Kutu rakamı değil satırı kaplar; yeni numara metinle aynı boyda yazılır. */ const u = n.h * 0.3, x = Math.max(0, (n.x - 1 - x0) / box.w), y = Math.max(0, (n.y - u - y0) / box.h); return { x, y, w: Math.min(1 - x, (n.w + 2) / box.w), h: Math.min(1 - y, (n.y + n.h + u - y0) / box.h - y) }; };
  return { blob: await kodla(c), w: Math.round(box.w * K), h: Math.round(box.h * K), num: m ? numberBox(c, { words: own }, box, scale, +m[1]) : raw ? null : asili(asiliNumara(ink, t)), body: ok ? raw.replace(m?.[0] ?? "", "").trim().slice(0, 8000) : "", box, erken };
}
/** Sayfa süsü bulunmadan kırpılan soruyu, süs bulununca yeniden kırpar; sınır değişmediyse null döner. */
export async function gecKirp(b: Belge, no: number, sel: Box, once: Kirpim): Promise<Kirpim | null> {
  if (!once.erken || !(await sablonBul(b, no))) return null; const c = await kirp(b, no, sel), p = c?.box, q = once.box; return p && Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y), Math.abs(p.x + p.w - q.x - q.w), Math.abs(p.y + p.h - q.y - q.h)) > 1.5 ? c : null;
}
/** Sayfa ya da sütun değiştiren sorunun devamını alta ekler. ust: üstteki parça ortak metindir, numara alttaki soruya aittir. */
export async function altaEkle(a: Pick<Kirpim, "blob" | "w" | "h" | "num" | "body">, b: Pick<Kirpim, "blob" | "w" | "h" | "num" | "body">, ust = false): Promise<Omit<Kirpim, "box">> {
  const [p, q] = await Promise.all([createImageBitmap(a.blob), createImageBitmap(b.blob)]), k = p.width / a.w, gap = Math.round(14 * k), qw = Math.round(b.w * k), qh = Math.round(b.h * k), c = document.createElement("canvas"); c.width = Math.max(p.width, qw); c.height = p.height + gap + qh;
  const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high"; g.drawImage(p, 0, 0); g.drawImage(q, 0, p.height + gap, qw, qh);
  const alt = p.height + gap, num = ust ? b.num && { x: (b.num.x * qw) / c.width, w: (b.num.w * qw) / c.width, y: (alt + b.num.y * qh) / c.height, h: (b.num.h * qh) / c.height } : a.num && { x: (a.num.x * p.width) / c.width, w: (a.num.w * p.width) / c.width, y: (a.num.y * p.height) / c.height, h: (a.num.h * p.height) / c.height }; p.close(); q.close();
  return { blob: await kodla(c), w: Math.round(c.width / k), h: Math.round(c.height / k), num, body: [a.body, b.body].filter(Boolean).join("\n") };
}
/** Aynı kitapçığın öbür sayfalarında hep aynı yerde duran baskıyı (filigranı) çıkarır; sorunun parçalarıyla aynı ölçüde bir görsel döner. */
export async function filigranKatmani(docs: Belge[], parts: { doc: string; page: number; box: Box }[], w: number, h: number): Promise<Blob | null> {
  const ara = 14, c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); let y = 0, var_ = false; const bitis = performance.now() + 9000;
  if (Math.abs(parts.reduce((n, p) => n + Math.round(p.box.h * K), 0) + ara * (parts.length - 1) - h) > 3) return null;
  for (const p of parts) { const b = docs.find((x) => x.id === p.doc), P = b?.pages[p.page - 1], H = Math.round(p.box.h * K);
    if (b?.pdf && P) { const uygun = (n: number) => n !== p.page && Math.abs(b.pages[n - 1].w - P.w) + Math.abs(b.pages[n - 1].h - P.h) < 1, hepsi = b.pages.map((_, i) => i + 1).filter(uygun).sort((x, z) => Math.abs(x - p.page) - Math.abs(z - p.page)), yuz = hepsi.filter((n) => n % 2 === p.page % 2), l = (yuz.length >= 4 ? yuz : hepsi).slice(0, 7), s: Uint8ClampedArray[] = []; let W = 0, Y = 0;
      if (l.length >= 3) for (const n of l) { if (performance.now() > bitis && s.length >= 3) break; const r = ciz(b, n, p.box, K); await r.done; W = r.canvas.width; Y = r.canvas.height; s.push(r.canvas.getContext("2d")!.getImageData(0, 0, W, Y).data); r.canvas.width = 0; await birak(b, n); }
      if (s.length >= 3) { const im = new ImageData(W, Y), o = im.data.fill(255), L = new Array<number>(s.length), need = Math.ceil(s.length * 0.6);
        for (let i = 0; i < o.length; i += 4) { let ak = 0; for (let k = 0; k < s.length; k++) { L[k] = (s[k][i] * 3 + s[k][i + 1] * 6 + s[k][i + 2]) / 10; if (L[k] < 247) ak++; } if (ak < need) continue; const m = [...L].sort((a, z) => a - z)[s.length >> 1]; if (m >= 247) continue; let n = 0, at = 0; for (let k = 0; k < s.length; k++) if (Math.abs(L[k] - m) < 10) { n++; at = k; } if (n >= need) { o[i] = s[at][i]; o[i + 1] = s[at][i + 1]; o[i + 2] = s[at][i + 2]; var_ = true; } }
        const t = document.createElement("canvas"); t.width = W; t.height = Y; t.getContext("2d")!.putImageData(im, 0, 0); g.drawImage(t, 0, y); } }
    y += H + ara; }
  return var_ ? new Promise((r) => c.toBlob(r, "image/png")) : null;
}
