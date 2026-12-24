"use client";
import { buildInk, erase } from "../pdf/ink";
import type { Box } from "../pdf/types";
import { ciz, type Belge } from "../kirp/belge";
import { taranmisSayfa, type OkunanKelime } from "../kirp/ocr";
import { cikar, type Cikti, type SayfaGirdi } from "./cikar";
import type { Blok } from "./model";
import { bozukMu, sayfaKelimeleri } from "./pdf-oku";
/** Bir kerede okunan en çok sayfa; daha uzun belgeden aralık seçilir. */
export const AZAMI = 60;
export interface SayfaKaynagi { no: number; doc: string; yerel: number; w: number; h: number; ocr: boolean; /** Eğikliği düzeltilmiş tarama */ resim?: Blob }
export interface Alinan extends Cikti { sayfalar: SayfaKaynagi[]; gorseller: Record<string, Blob>; okunamayan: number[] }
export const blobYap = (c: HTMLCanvasElement, tur = "image/webp", q = 0.94) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Görüntü hazırlanamadı."))), tur, q));
function ayir(g: SayfaGirdi[]): Promise<Cikti> {
  return new Promise((ok, no) => { const burada = () => { try { ok(cikar(g)); } catch (e) { no(e); } }; let w: Worker; try { w = new Worker(new URL("./cikar.worker.ts", import.meta.url), { type: "module" }); } catch { burada(); return; } w.onmessage = (e: MessageEvent<{ c?: Cikti }>) => { w.terminate(); if (e.data.c) ok(e.data.c); else burada(); }; w.onerror = (e) => { e.preventDefault(); w.terminate(); burada(); }; w.postMessage(g); });
}
/** Sayfaları sırayla okur (gömülü metin ya da OCR), sonra bölümlere ayırtır. Dosya bilgisayardan çıkmaz. */
export async function al(l: { b: Belge; ilk: number; son: number }[], on: (m: string, yuzde: number) => void, durdu: () => boolean): Promise<Alinan | null> {
  const { Util } = await import("pdfjs-dist/legacy/build/pdf.mjs"), girdi: SayfaGirdi[] = [], sayfalar: SayfaKaynagi[] = [], okunamayan: number[] = [], T = l.reduce((n, x) => n + x.son - x.ilk + 1, 0); let no = 0;
  for (const { b, ilk, son } of l) for (let y = ilk; y <= son; y++) {
    if (durdu()) return null; no++; on(`${no}/${T} sayfa okunuyor`, ((no - 1) / T) * 88);
    if (b.pdf) {
      const p = await b.pdf.getPage(y), vp = p.getViewport({ scale: 1 }); b.pages[y - 1] = { w: vp.width, h: vp.height }; const r = ciz(b, y, { x: 0, y: 0, w: vp.width, h: vp.height }, Math.min(220 / 72, 3400 / Math.max(vp.width, vp.height))); await r.done; // çizim, yazı tipi adlarını da yükler
      const { words, dikey } = await sayfaKelimeleri(p, Util.transform as never), { width: W, height: H } = r.canvas, ink = buildInk(r.canvas.getContext("2d")!.getImageData(0, 0, W, H).data, W, H, vp.width, vp.height); r.canvas.width = 0; const dolu = ink.data.some((v) => v === 2);
      if (!bozukMu(words) || !dolu) { for (const d of dikey) erase(ink, d); girdi.push({ no, width: vp.width, height: vp.height, words, ink, ocr: false }); sayfalar.push({ no, doc: b.id, yerel: y, w: vp.width, h: vp.height, ocr: false }); await new Promise((x) => setTimeout(x)); continue; }
      on(`${no}/${T} sayfa taranmış, yazısı okunuyor`, ((no - 0.5) / T) * 88);
    }
    const t = (await taranmisSayfa(b, y, true))!, { width: w, height: h, ink } = t.sayfa, words: OkunanKelime[] = t.sayfa.words; if (!words.length) okunamayan.push(no);
    // Güveni çok düşük kısa parçalar çizim kırıntısıdır; metne karışmaz ama şekil olarak görselde kalır.
    girdi.push({ no, width: w, height: h, words: words.filter((k) => k.guven >= 30 || (k.guven >= 12 && k.text.trim().length > 3)), ink, ocr: true }); sayfalar.push({ no, doc: b.id, yerel: y, w, h, ocr: true, resim: await blobYap(t.tuval, "image/webp", 0.9) }); t.tuval.width = 0;
  }
  if (durdu()) return null; on("Bölümler ayrılıyor", 90); const c = await ayir(girdi); if (durdu()) return null;
  const gorseller: Record<string, Blob> = {}, gs = c.bloklar.filter((b): b is Extract<Blok, { t: "gorsel" }> => b.t === "gorsel"), acik = new Map<number, ImageBitmap>();
  for (const [i, g] of gs.entries()) { if (durdu()) return null; on(`Şekiller hazırlanıyor (${i + 1}/${gs.length})`, 92 + (i / gs.length) * 8); const s = sayfalar[g.kaynak!.sayfa - 1], b = l.find((x) => x.b.id === s.doc)!.b, r = await alan(b, s, g.kaynak!, 240 / 72, acik); g.path = `yerel:${g.id}`; g.w = r.width; g.h = r.height; gorseller[g.id] = await blobYap(r); r.width = 0; }
  acik.forEach((b) => b.close()); return { ...c, sayfalar, gorseller, okunamayan };
}
/** Özgün sayfanın bir bölümünü çizer. */
export async function alan(b: Belge | undefined, s: SayfaKaynagi, r: Box, olcek: number, acik?: Map<number, ImageBitmap>): Promise<HTMLCanvasElement> {
  if (!s.resim) { if (!b) throw new Error("Özgün dosya açık değil."); const c = ciz(b, s.yerel, r, olcek); await c.done; return c.canvas; }
  const im = acik?.get(s.no) ?? (await createImageBitmap(s.resim)), k = im.width / s.w, o = Math.min(olcek, k), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(r.w * o)); c.height = Math.max(1, Math.round(r.h * o)); const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high"; g.drawImage(im, r.x * k, r.y * k, r.w * k, r.h * k, 0, 0, c.width, c.height); if (acik) acik.set(s.no, im); else im.close(); return c;
}
