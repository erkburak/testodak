import "server-only";
import { loadImage, createCanvas, type Canvas } from "@napi-rs/canvas";
import { AppError } from "../errors";
import { numberBox, type NumBox } from "./numara";
import { detectQuestions } from "./segment";
import { cropRegions, openPdf, renderImage, renderPdfPage, type RenderedPage } from "./render";
import type { DetectedQuestion, DetectionResult, PageData, Region, Word } from "./types";
export interface Crop { png: Buffer; w: number; h: number }
type Light = Omit<RenderedPage, "canvas"> & { png: Buffer };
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
export { numberBox, type NumBox } from "./numara";
