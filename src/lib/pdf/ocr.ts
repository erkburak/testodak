import os from "node:os";
import path from "node:path";
import { mkdirSync } from "node:fs";
import type { Worker } from "tesseract.js";
import type { Word } from "./types";

let workerP: Promise<Worker> | null = null;
let idle: NodeJS.Timeout | undefined;

async function getWorker() {
  workerP ??= (async () => {
    const { createWorker } = await import("tesseract.js");
    const cachePath = path.join(os.tmpdir(), "testodak-ocr");
    mkdirSync(cachePath, { recursive: true });
    // Dil dosyası projeyle gelir; çalışırken dış sunucudan indirilmez.
    return createWorker("tur", 1, { cachePath, langPath: path.join(process.cwd(), "assets/ocr"), gzip: true });
  })().catch((e) => { workerP = null; throw e; });
  return workerP;
}

/** Çöken işçi hiç yanıt vermeyebilir; bekleme sınırsız olmamalı. */
const LIMIT = 50_000;
function within<T>(p: Promise<T>): Promise<T> { let t: NodeJS.Timeout; return Promise.race([p, new Promise<never>((_, no) => { t = setTimeout(() => no(new Error("OCR zaman aşımı")), LIMIT); })]).finally(() => clearTimeout(t)); }
/** Türkçe OCR. Kelime kutularını PDF noktasına çevirir. */
export async function ocrWords(png: Buffer, scale: number): Promise<Word[]> {
  clearTimeout(idle);
  let w: Worker, data: Awaited<ReturnType<Worker["recognize"]>>["data"];
  try { w = await within(getWorker()); ({ data } = await within(w.recognize(png, {}, { blocks: true, text: false }))); }
  catch (e) { const old = workerP; workerP = null; void old?.then((x) => x.terminate()).catch(() => {}); throw e; }
  const out: Word[] = [];
  for (const b of data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) for (const k of l.words) {
    if (k.confidence < 25 || !k.text.trim()) continue;
    const { x0, y0, x1, y1 } = k.bbox;
    out.push({ text: k.text, box: { x: x0 / scale, y: y0 / scale, w: (x1 - x0) / scale, h: (y1 - y0) / scale } });
  }
  idle = setTimeout(() => { workerP = null; void w.terminate(); }, 60_000);
  idle.unref?.();
  return out;
}
