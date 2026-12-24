"use client";
import type { Worker } from "tesseract.js";
import { buildInk, CELL, estimateSkew, removeRules, scanGutter } from "../pdf/ink";
import type { Box, InkGrid, PageData, Word } from "../pdf/types";
import { buildLines } from "../pdf/segment";
import { belgeAc, belgeKapat, beyazlat, ciz, type Belge } from "./belge";
export interface OkunanKelime extends Word { /** 0–100 */ guven: number }
let isci: Promise<Worker> | null = null, bos: ReturnType<typeof setTimeout> | undefined;
const YOL = "/ocr";
function getir() {
  isci ??= (async () => { const { createWorker } = await import("tesseract.js"), k = location.origin + YOL; return createWorker("tur", 1, { workerPath: `${k}/worker.min.js`, corePath: k, langPath: k, gzip: true, workerBlobURL: false }); })().catch((e) => { isci = null; throw e; });
  return isci;
}
const sureli = <T,>(p: Promise<T>, ms: number) => { let t: ReturnType<typeof setTimeout>; return Promise.race([p, new Promise<never>((_, no) => { t = setTimeout(() => no(new Error("OCR zaman aşımı")), ms); })]).finally(() => clearTimeout(t)); };
const tuval = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); const g = c.getContext("2d", { willReadFrequently: true })!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); return { c, g }; };
/** Türkçe OCR, öğretmenin tarayıcısında çalışır. Kelime kutuları PDF noktasına çevrilir. */
async function oku(c: HTMLCanvasElement, scale: number): Promise<OkunanKelime[]> {
  clearTimeout(bos); let w: Worker, data: Awaited<ReturnType<Worker["recognize"]>>["data"];
  try { w = await sureli(getir(), 90_000); ({ data } = await sureli(w.recognize(c, {}, { blocks: true, text: false }), 90_000)); } catch (e) { const x = isci; isci = null; void x?.then((k) => k.terminate()).catch(() => {}); throw e; }
  bos = setTimeout(() => { isci = null; void w.terminate(); }, 90_000); const out: OkunanKelime[] = [];
  for (const b of data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) for (const k of l.words) { if (!k.text.trim()) continue; const { x0, y0, x1, y1 } = k.bbox; out.push({ text: k.text, guven: k.confidence, box: { x: x0 / scale, y: y0 / scale, w: (x1 - x0) / scale, h: (y1 - y0) / scale } }); }
  return out;
}
export interface Taranmis { sayfa: PageData & { words: OkunanKelime[] }; /** Düzeltilen eğiklik (derece) */ egim: number; tuval: HTMLCanvasElement; olcek: number }
/** Taranmış sayfayı ya da fotoğrafı temizler, eğikliğini düzeltir ve yazısını okur. Yazı bulunamazsa null döner. */
export async function taranmisSayfa(b: Belge, no: number, hep = false): Promise<Taranmis | null> {
  const { w, h } = b.pages[no - 1], scale = b.bmp ? Math.min(b.bmp.width / 595, 3400 / Math.max(w, h)) : Math.min(300 / 72, 3400 / Math.max(w, h)), r = ciz(b, no, { x: 0, y: 0, w, h }, scale); await r.done;
  let c = r.canvas; const g0 = c.getContext("2d", { willReadFrequently: true })!, im = g0.getImageData(0, 0, c.width, c.height); if (b.bmp) { beyazlat(im.data, c.width, c.height); g0.putImageData(im, 0, 0); }
  let ink: InkGrid = buildInk(im.data, c.width, c.height, w, h); const egim = estimateSkew(ink);
  if (egim) { const t = tuval(c.width, c.height); t.g.translate(c.width / 2, c.height / 2); t.g.rotate((-egim * Math.PI) / 180); t.g.drawImage(c, -c.width / 2, -c.height / 2); t.g.setTransform(1, 0, 0, 1, 0, 0); c = t.c; ink = buildInk(t.g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, w, h); }
  // Sütun çizgisi OCR'ı yanıltır; yalnızca okuma kopyasından silinir. İki sütun ayrı ayrı okunur.
  const ruled: InkGrid = { ...ink, data: ink.data.slice() }; removeRules({ no, width: w, height: h, words: [], ink: ruled, source: "yok" });
  const t = tuval(c.width, c.height); t.g.drawImage(c, 0, 0); t.g.fillStyle = "#fff"; for (let i = 0; i < ruled.data.length; i++) if (ink.data[i] && !ruled.data[i]) t.g.fillRect((i % ink.cols) * CELL * scale - 1, Math.floor(i / ink.cols) * CELL * scale - 1, CELL * scale + 2, CELL * scale + 2);
  const cut = Math.round(scanGutter(ruled) * scale), words: OkunanKelime[] = [];
  try { for (const [a, z] of cut ? [[0, cut], [cut, c.width]] : [[0, c.width]]) { const p = tuval(z - a, c.height); p.g.drawImage(t.c, -a, 0); for (const k of await oku(p.c, scale)) words.push({ ...k, box: { ...k.box, x: k.box.x + a / scale } }); p.c.width = 0; } } catch (e) { console.warn("ocr", no, e); }
  t.c.width = 0; const iyi = words.filter((k) => k.guven >= 25); if (!iyi.length && !hep) return null;
  return { sayfa: { no, width: w, height: h, words: hep ? words : iyi, ink, source: iyi.length ? "ocr" : "yok" }, egim, tuval: c, olcek: scale };
}
/** Tek bir parçanın yazısını okur; yalnızca öğretmen isteyince çalışır. */
export async function parcaOku(f: File): Promise<string> {
  const b = await belgeAc(f); try { const t = await taranmisSayfa(b, 1, true); if (!t) return ""; t.tuval.width = 0; return buildLines((t.sayfa.words as OkunanKelime[]).filter((k) => k.guven >= 30)).map((l) => l.text).join("\n"); } finally { belgeKapat(b); }
}
/** Düzeltilmiş sayfadaki alanı özgün (eğik) sayfada onu kapsayan dik kutuya çevirir. */
export function geriCevir(r: Box, derece: number, s: { w: number; h: number }): Box {
  const a = (derece * Math.PI) / 180, C = Math.cos(a), S = Math.sin(a), P = [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]].map(([x, y]) => { const u = x - s.w / 2, v = y - s.h / 2; return [u * C - v * S + s.w / 2, u * S + v * C + s.h / 2]; });
  const x = Math.max(0, Math.min(...P.map((p) => p[0]))), y = Math.max(0, Math.min(...P.map((p) => p[1]))); return { x, y, w: Math.min(s.w, Math.max(...P.map((p) => p[0]))) - x, h: Math.min(s.h, Math.max(...P.map((p) => p[1]))) - y };
}
