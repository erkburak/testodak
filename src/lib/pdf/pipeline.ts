import "server-only";
import { loadImage, createCanvas, type Canvas } from "@napi-rs/canvas";
import { AppError } from "../errors";
import { detectQuestions } from "./segment";
import { cropRegions, openPdf, renderImage, renderPdfPage, type RenderedPage } from "./render";
import type { DetectedQuestion, DetectionResult, PageData, Region, Word } from "./types";
export interface Crop { png: Buffer; w: number; h: number }
export interface NumBox { x: number; y: number; w: number; h: number }
type Light = Omit<RenderedPage, "canvas"> & { png: Buffer };
/** Kırpılmış görselde soru numarasını kaplayan kutu (0-1 oranı). Emin olunamazsa null. */
export function numberBox(crop: Canvas, page: Pick<PageData, "words">, region: Region, scale: number, number: number): NumBox | null {
  const re = new RegExp(`^(?:soru\\s*)?${number}\\s*[.)\\-–:]*`, "iu");
  const w = page.words.filter((k) => re.test(k.text.trim()) && !/^\d+[.,]\d/.test(k.text.trim()) && k.box.y >= region.y - 4 && k.box.y < region.y + 42 && k.box.x >= region.x - 4 && k.box.x < region.x + 36).sort((a, b) => +/^\d+$/.test(a.text.trim()) - +/^\d+$/.test(b.text.trim()) || a.box.x - b.box.x)[0];
  // Numara, sorunun en solundaki öğedir; kesrin payı gibi içerideki bir sayı numara sanılıp üstüne yazılmamalı.
  if (!w || page.words.some((k) => k !== w && k.text.trim() && k.box.x + k.box.w <= w.box.x + 1 && k.box.x >= region.x - 4 && Math.abs(k.box.y + k.box.h / 2 - w.box.y - w.box.h / 2) < Math.max(k.box.h, w.box.h))) return null;
  const t = w.text.trim(), m = t.match(re)![0].trimEnd(), est = w.box.w * (m.length / t.length) * scale, alone = m.length === t.length;
  const x0 = Math.max(0, Math.floor((w.box.x - region.x) * scale) - 3), y0 = Math.max(0, Math.floor((w.box.y - region.y) * scale) - 2), h = Math.min(crop.height - y0, Math.ceil(w.box.h * scale * 1.12) + 4), W = Math.min(crop.width - x0, Math.ceil(est * 2.2 + w.box.h * scale));
  if (W < 4 || h < 4) return null;
  const px = crop.getContext("2d").getImageData(x0, y0, W, h).data, ink = Array.from({ length: W }, (_, x) => { for (let y = 0; y < h; y++) { const i = (y * W + x) * 4; if (px[i] + px[i + 1] + px[i + 2] < 480) return true; } return false; });
  // Numaranın bittiği yer: tahmine en yakın, harf aralığından geniş ilk boşluk.
  const min = Math.max(3, w.box.h * scale * 0.13); let end = 0, run = 0, seen = false;
  for (let x = 0; x < W; x++) { if (ink[x]) { if (seen && run >= min && x - run >= est * 0.6) { end = x - run + Math.floor(run / 2); break; } seen = true; run = 0; } else run++; }
  if (!end) { if (!alone && !(run >= min)) return null; end = W - Math.max(0, run - 2); }
  if (!seen || end > est * 2 + 6) return null;
  // Ayrı yazılmış nokta: numaranın hemen sağında, yalnızca alt yarıda duran küçük leke.
  if (!/[.)\-–:]$/.test(m) || end < est) { const H = w.box.h * scale; let a = end; while (a < W && !ink[a]) a++; let b = a; while (b < W && ink[b]) b++; const low = (() => { for (let x = a; x < b; x++) for (let y = 0; y < h * 0.5; y++) { const i = (y * W + x) * 4; if (px[i] + px[i + 1] + px[i + 2] < 480) return false; } return true; })(); if (b > a && a - end < H * 0.4 && b - a < H * 0.35 && low) end = Math.min(W, b + 2); }
  return { x: x0 / crop.width, y: y0 / crop.height, w: end / crop.width, h: h / crop.height };
}
/** Yarıçapı küçük tut: aynı anda en çok üç sayfanın pikselleri bellekte kalır. */
export function pageStore(pages: Light[]) {
  const cache = new Map<number, Canvas>();
  const load = async (no: number) => {
    let c = cache.get(no); if (c) return c;
    const p = pages.find((x) => x.no === no); if (!p) throw new AppError(`${no}. sayfa bulunamadı.`);
    const im = await loadImage(p.png); c = createCanvas(im.width, im.height); c.getContext("2d").drawImage(im, 0, 0);
    if (cache.size >= 3) cache.delete(cache.keys().next().value!); cache.set(no, c); return c;
  };
  return { async crop(regions: Region[], number?: number): Promise<Crop & { num: NumBox | null }> {
    const m = new Map<number, { canvas: Canvas; scale: number }>();
    for (const r of regions) m.set(r.page, { canvas: await load(r.page), scale: pages.find((p) => p.no === r.page)!.scale });
    const c = cropRegions(regions, m), p = pages.find((x) => x.no === regions[0].page)!;
    return { png: await c.encode("png"), w: c.width, h: c.height, num: number == null ? null : numberBox(c, p, regions[0], p.scale, number) };
  } };
}
/** Süre dolmadan durulur; okunan sayfalar kayıtlıdır, iş kaldığı yerden sürer. */
export class ScanPause extends Error {}
export interface Resume { known: Map<number, Word[]>; save: (no: number, words: Word[]) => Promise<void>; deadline: number }
export interface Analysis { pages: Light[]; result: DetectionResult; total: number; previews: Map<number, Buffer>; store: ReturnType<typeof pageStore> }
export async function analyze(data: Buffer, mime: string, o: { maxPages: number; ocr?: boolean; only?: number[]; onPage?: (i: number, n: number, scanned: boolean) => Promise<void>; resume?: Resume }): Promise<Analysis> {
  const pages: Light[] = [], previews = new Map<number, Buffer>(); let total = 1, ocr = o.ocr ?? true, scanned = false, failed = 0, read = 0;
  const opts = (no: number) => ({ ocr, known: o.resume?.known.get(no), before: () => { if (o.resume && read && Date.now() > o.resume.deadline) throw new ScanPause(); } });
  const add = async (p: RenderedPage) => {
    if (p.ocrFailed) { failed++; ocr = false; } else if (p.source === "ocr") { scanned = true; if (o.resume && !o.resume.known.has(p.no)) { await o.resume.save(p.no, p.words); read++; } }
    const { canvas, ...rest } = p, k = Math.min(1, 1100 / canvas.width), v = createCanvas(Math.round(canvas.width * k), Math.round(canvas.height * k));
    const g = v.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(canvas, 0, 0, v.width, v.height);
    previews.set(p.no, await v.encode("webp", 82)); pages.push({ ...rest, png: await canvas.encode("png") });
  };
  if (mime === "application/pdf") {
    const doc = await openPdf(data); total = doc.numPages;
    try { const list = o.only ?? Array.from({ length: Math.min(total, o.maxPages) }, (_, i) => i + 1); for (const [i, no] of list.entries()) { await add(await renderPdfPage(doc, no, opts(no))); await o.onPage?.(i + 1, list.length, scanned); } } finally { await doc.loadingTask.destroy(); }
  } else await add(await renderImage(data, 1, opts(1)));
  const result = o.only ? { questions: [], warnings: [], columns: 1, answerKeyFound: false } : detectQuestions(pages);
  if (total > pages.length && !o.only) result.warnings.push(`Belge ${total} sayfa; planınızın sınırı nedeniyle ilk ${pages.length} sayfa işlendi.`);
  if (failed) result.warnings.push("Taranmış sayfalardaki yazılar okunamadı. Soruları sayfa üzerinde elle çizebilir ya da belgeyi daha sonra yeniden yükleyebilirsiniz.");
  return { pages, result, total, previews, store: pageStore(pages) };
}
export const pageText = (p: PageData) => [...p.words].map((w) => w.text).join(" ");
export type { DetectedQuestion };
