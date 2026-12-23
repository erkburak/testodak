import { createCanvas, loadImage, type Canvas } from "@napi-rs/canvas";
import path from "node:path";
import { buildInk, CELL, erase, estimateSkew, removeRules } from "./ink";
import { ocrWords } from "./ocr";
import { AppError } from "../errors";
import type { Box, InkGrid, PageData, Region, Word } from "./types";

export const DPI = 220;
const SCALE = DPI / 72;

export interface RenderedPage extends PageData { canvas: Canvas; scale: number }
/** known: önceki çalışmada okunan kelimeler. before: OCR başlamadan süre denetimi. */
export interface OcrOpts { ocr: boolean; known?: Word[]; before?: () => void }
export class PdfError extends AppError {}

const fsAsset = (d: string) => path.join(process.cwd(), "node_modules/pdfjs-dist", d).replaceAll("\\", "/") + "/";

export async function openPdf(data: Uint8Array) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  try {
    return await pdfjs.getDocument({
      data: new Uint8Array(data), verbosity: 0, isEvalSupported: false, disableFontFace: true, useSystemFonts: false,
      standardFontDataUrl: fsAsset("standard_fonts"), cMapUrl: fsAsset("cmaps"), cMapPacked: true, wasmUrl: fsAsset("wasm"), iccUrl: fsAsset("iccs"),
    } as Parameters<typeof pdfjs.getDocument>[0]).promise;
  } catch (e) {
    const name = (e as Error).name;
    if (name === "PasswordException") throw new PdfError("Bu PDF parola korumalı. Parolasını kaldırıp yeniden yükleyin.");
    throw new PdfError("PDF açılamadı. Dosya bozuk ya da desteklenmeyen bir biçimde olabilir.");
  }
}
export type PdfDoc = Awaited<ReturnType<typeof openPdf>>;

function garbled(words: Word[]) {
  const s = words.map((w) => w.text).join("");
  if (!s.length) return true;
  const bad = [...s].filter((c) => /[\uE000-\uF8FF\uFFFD\u0000-\u0008]/.test(c)).length;
  return bad / s.length > 0.3;
}

export async function renderPdfPage(doc: PdfDoc, no: number, opts: OcrOpts): Promise<RenderedPage> {
  const page = await doc.getPage(no);
  const vp1 = page.getViewport({ scale: 1 });
  // Aşırı büyük sayfalarda belleği korumak için ölçeği sınırla.
  const scale = Math.min(SCALE, 3400 / Math.max(vp1.width, vp1.height));
  const vp = page.getViewport({ scale });
  const canvas = createCanvas(Math.ceil(vp.width), Math.ceil(vp.height));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas: canvas as never, canvasContext: ctx as never, viewport: vp }).promise;
  const tc = await page.getTextContent();
  const words: Word[] = [], margins: Box[] = [];
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  for (const it of tc.items) {
    if (!("str" in it) || !it.str.trim()) continue;
    const m = pdfjs.Util.transform(vp1.transform, it.transform);
    const h = Math.hypot(m[2], m[3]) || it.height || 10;
    if (Math.abs(m[1]) > Math.abs(m[0]) * 0.2) {
      // Sütun arasındaki ya da kenardaki uzun dikey yazılar soru içeriği değildir.
      const len = it.width, up = m[1] < 0;
      const mid = Math.abs(m[4] / vp1.width - 0.5) < 0.05 || m[4] < vp1.width * 0.06 || m[4] > vp1.width * 0.94;
      if (mid) margins.push({ x: m[4] - h - 1, y: up ? m[5] - len - 1 : m[5] - 1, w: h * 2 + 2, h: len + 2 });
      continue;
    }
    words.push({ text: it.str, box: { x: m[4], y: m[5] - h * 0.8, w: it.width, h } });
  }
  page.cleanup();
  return finish(no, canvas, vp1.width, vp1.height, scale, words, opts, margins);
}

export async function renderImage(data: Uint8Array, no: number, opts: OcrOpts): Promise<RenderedPage> {
  const sharp = (await import("sharp")).default;
  let png: Buffer;
  try {
    png = await sharp(data, { limitInputPixels: 60_000_000 }).rotate().resize({ width: 3000, height: 3400, fit: "inside", withoutEnlargement: true }).flatten({ background: "#fff" }).png().toBuffer();
  } catch { throw new PdfError("Görsel okunamadı. JPG, PNG veya WEBP biçiminde bir dosya yükleyin."); }
  const img = await loadImage(png);
  const canvas = createCanvas(img.width, img.height);
  canvas.getContext("2d").drawImage(img, 0, 0);
  const scale = img.width / 595;
  return finish(no, canvas, 595, img.height / scale, scale, [], opts);
}

/** Ortadaki boş oluğun yeri (pt); yoksa 0. */
function scanGutter(ink: InkGrid): number {
  const { cols, rows, data } = ink;
  let used = 0;
  const n = new Uint32Array(cols);
  for (let y = 0; y < rows; y++) { let any = 0; for (let x = 0; x < cols; x++) if (data[y * cols + x]) { n[x]++; any = 1; } used += any; }
  let run = 0, len = 0, end = 0;
  for (let x = Math.floor(cols * 0.42); x < cols * 0.58; x++) { if (n[x] < used * 0.13) { if (++run > len) { len = run; end = x; } } else run = 0; }
  return len * CELL >= 6 ? (end - len / 2) * CELL : 0;
}

async function finish(no: number, canvas: Canvas, width: number, height: number, scale: number, words: Word[], opts: OcrOpts, margins: Box[] = []): Promise<RenderedPage> {
  let px = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
  let ink = buildInk(px, canvas.width, canvas.height, width, height);
  // Aynı hizadaki dikey yazı parçalarını tek şerit olarak sil.
  for (const m of margins) {
    const g = margins.filter((o) => Math.abs(o.x - m.x) < 4), y = Math.min(...g.map((o) => o.y));
    erase(ink, { ...m, y, h: Math.max(...g.map((o) => o.y + o.h)) - y });
  }
  let source: PageData["source"] = words.length ? "metin" : "yok";
  let count = 0;
  for (let i = 0; i < ink.data.length; i++) count += ink.data[i];
  const chars = words.reduce((n, w) => n + w.text.length, 0);
  if (count > 2500 && (chars < 40 || garbled(words))) {
    // Taranmış sayfa: önce eğikliği düzelt, sonra sütun çizgilerini OCR kopyasından sil.
    const skew = estimateSkew(ink);
    if (skew) {
      const r = createCanvas(canvas.width, canvas.height), g = r.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, r.width, r.height);
      g.translate(r.width / 2, r.height / 2); g.rotate((-skew * Math.PI) / 180); g.drawImage(canvas, -r.width / 2, -r.height / 2);
      canvas = r;
      px = g.getImageData(0, 0, r.width, r.height).data;
      ink = buildInk(px, r.width, r.height, width, height);
    }
    if (opts.known) return { no, width, height, words: opts.known, ink, source: "ocr", canvas, scale };
    if (!opts.ocr) return { no, width, height, words, ink, source, canvas, scale };
    opts.before?.();
    const clean = createCanvas(canvas.width, canvas.height), cg = clean.getContext("2d");
    cg.drawImage(canvas, 0, 0);
    const ruled = { cols: ink.cols, rows: ink.rows, data: ink.data.slice() };
    removeRules({ no, width, height, words: [], ink: ruled, source: "yok" });
    cg.fillStyle = "#fff";
    for (let i = 0; i < ruled.data.length; i++) if (ink.data[i] && !ruled.data[i]) cg.fillRect((i % ink.cols) * CELL * scale - 1, Math.floor(i / ink.cols) * CELL * scale - 1, CELL * scale + 2, CELL * scale + 2);
    // İki sütunlu taramada sütunları ayrı okumak, satırların birbirine karışmasını önler.
    const cut = scanGutter(ruled) * scale;
    const got: Word[] = [];
    try { for (const [x0, x1] of cut ? [[0, cut], [cut, clean.width]] : [[0, clean.width]]) {
      const part = createCanvas(Math.round(x1 - x0), clean.height), pg = part.getContext("2d");
      pg.fillStyle = "#fff"; pg.fillRect(0, 0, part.width, part.height);
      pg.drawImage(clean, -Math.round(x0), 0);
      for (const w of await ocrWords(await part.encode("png"), scale)) got.push({ ...w, box: { ...w.box, x: w.box.x + x0 / scale } });
    } } catch (e) { console.error("ocr", no, e); return { no, width, height, words, ink, source, canvas, scale, ocrFailed: true }; }
    if (got.length) { words = got; source = "ocr"; }
  }
  return { no, width, height, words, ink, source, canvas, scale };
}

/** Bölgeleri orijinal çözünürlükte keser; birden fazlaysa alt alta birleştirir. */
export function cropRegions(regions: Region[], pages: Map<number, { canvas: Canvas; scale: number }>): Canvas {
  const parts = regions.map((r) => {
    const p = pages.get(r.page);
    if (!p) throw new PdfError(`${r.page}. sayfa görüntüsü bulunamadı.`);
    const x = Math.max(0, Math.floor(r.x * p.scale)), y = Math.max(0, Math.floor(r.y * p.scale));
    return { c: p.canvas, x, y, w: Math.min(p.canvas.width - x, Math.ceil(r.w * p.scale)), h: Math.min(p.canvas.height - y, Math.ceil(r.h * p.scale)) };
  });
  const gap = 14;
  const out = createCanvas(Math.max(...parts.map((p) => p.w)), parts.reduce((n, p) => n + p.h, gap * (parts.length - 1)));
  const ctx = out.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, out.width, out.height);
  let y = 0;
  for (const p of parts) { ctx.drawImage(p.c, p.x, p.y, p.w, p.h, 0, y, p.w, p.h); y += p.h + gap; }
  return out;
}
