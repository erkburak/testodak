"use client";
import { buildInk, erase } from "../pdf/ink";
import { detectQuestions } from "../pdf/segment";
import type { Box, PageData, Region, Word } from "../pdf/types";
import { ciz, type Belge } from "./belge";
import { geriCevir, taranmisSayfa } from "./ocr";
/** Belgede kendiliğinden bulunan, henüz kâğıda eklenmemiş soru. */
export interface Aday { id: string; n: number; regions: Region[]; ortak: Region[]; ortakId: string | null; answer: string | null; emin: boolean; /** Sınır OCR ile bulundu, kırparken yeniden daraltılır. */ tarama: boolean }
export interface Bulunan { adaylar: Aday[]; taranmis: number; okunan: number }
const MAX = 150;
/** Sunucudaki algılama motorunu tarayıcıda çalıştırır; dosya bilgisayardan çıkmaz. Metni seçilemeyen sayfa ve fotoğraflar tarayıcıdaki OCR ile okunur. */
export async function bul(b: Belge, on: (i: number, n: number) => void, durdu: () => boolean): Promise<Bulunan | null> {
  const { Util } = await import("pdfjs-dist/legacy/build/pdf.mjs"), pages: PageData[] = [], n = Math.min(MAX, b.pages.length), egik = new Map<number, number>(); let taranmis = 0;
  for (let no = 1; no <= n; no++) {
    if (durdu()) return null; on(no, n);
    if (!b.pdf) { const s = await taranmisSayfa(b, no); if (s) { pages.push(s.sayfa); egik.set(no, s.egim); } else taranmis++; continue; }
    const p = await b.pdf.getPage(no), vp = p.getViewport({ scale: 1 }), words: Word[] = [], margins: Box[] = [];
    for (const it of (await p.getTextContent()).items) {
      if (!("str" in it) || !it.str.trim()) continue; const m = Util.transform(vp.transform, it.transform), h = Math.hypot(m[2], m[3]) || it.height || 10;
      if (Math.abs(m[1]) > Math.abs(m[0]) * 0.2) { const len = it.width; if (Math.abs(m[4] / vp.width - 0.5) < 0.05 || m[4] < vp.width * 0.06 || m[4] > vp.width * 0.94) margins.push({ x: m[4] - h - 1, y: m[1] < 0 ? m[5] - len - 1 : m[5] - 1, w: h * 2 + 2, h: len + 2 }); continue; }
      words.push({ text: it.str, box: { x: m[4], y: m[5] - h * 0.8, w: it.width, h } });
    }
    const s = words.map((w) => w.text).join(""), bad = (s.match(/[\uE000-\uF8FF\uFFFD\u0000-\u0008]/g) ?? []).length; if (s.length < 40 || bad / s.length > 0.3) { const o = await taranmisSayfa(b, no); if (o) { pages.push(o.sayfa); egik.set(no, o.egim); continue; } if (!words.length) continue; taranmis++; }
    // Sunucudaki motorla aynı çözünürlük: düşürülürse sınırdaki yazılar kırpığa karışabiliyor.
    const r = ciz(b, no, { x: 0, y: 0, w: vp.width, h: vp.height }, Math.min(220 / 72, 3400 / Math.max(vp.width, vp.height))); await r.done;
    const { width: W, height: H } = r.canvas, ink = buildInk(r.canvas.getContext("2d")!.getImageData(0, 0, W, H).data, W, H, vp.width, vp.height); r.canvas.width = 0;
    for (const m of margins) { const g = margins.filter((o) => Math.abs(o.x - m.x) < 4), y = Math.min(...g.map((o) => o.y)); erase(ink, { ...m, y, h: Math.max(...g.map((o) => o.y + o.h)) - y }); }
    pages.push({ no, width: vp.width, height: vp.height, words, ink, source: words.length ? "metin" : "yok" }); await new Promise((x) => setTimeout(x));
  }
  if (!pages.length) return { adaylar: [], taranmis, okunan: n };
  // Eğik tarama düzeltilmiş hâliyle incelenir; bulunan alan özgün sayfaya geri çevrilir.
  const duz = (r: Region): Region => { const d = egik.get(r.page); return d ? { page: r.page, ...geriCevir(r, d, b.pages[r.page - 1]) } : r; };
  const { questions } = detectQuestions(pages);
  return { taranmis, okunan: n, adaylar: questions.filter((q) => q.regions.length).map((q) => { const o = q.sharedRegions[0]; return { id: `${b.id}:${q.test}:${q.number}:${q.order}`, n: q.number, regions: q.regions.map(duz), ortak: q.sharedRegions.map(duz), tarama: q.regions.some((r) => egik.has(r.page)), ortakId: o ? `${b.id}:${o.page}:${Math.round(o.x)}:${Math.round(o.y)}` : null, answer: q.answer, emin: q.cropConfidence >= 0.7 }; }) };
}
