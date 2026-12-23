"use client";
import type { FormSpec } from "./form";
import type { Reading } from "./oku";
export interface Read { reading: Reading; sheet: { w: number; h: number; d: ArrayBuffer } }
export class ScanError extends Error { constructor(public code: string, m: string) { super(m); } }
/** Okuma ayrı iş parçacığında yapılır; kamera görüntüsü takılmaz. */
export function reader(specs: FormSpec[]) {
  const w = new Worker(new URL("./oku.worker.ts", import.meta.url), { type: "module" }), wait = new Map<number, { ok: (r: Read) => void; no: (e: Error) => void }>(); let n = 0;
  w.onmessage = (e) => { const { id, error, code, ...r } = e.data, p = wait.get(id); wait.delete(id); if (error) p?.no(new ScanError(code, error)); else p?.ok(r as Read); };
  w.onerror = () => { for (const p of wait.values()) p.no(new ScanError("hata", "Okuyucu başlatılamadı. Sayfayı yenileyin.")); wait.clear(); };
  return { read(src: CanvasImageSource, sw: number, sh: number, max = 1800) { const k = Math.min(1, max / Math.max(sw, sh)), c = document.createElement("canvas"); c.width = Math.round(sw * k); c.height = Math.round(sh * k); const x = c.getContext("2d", { willReadFrequently: true })!; x.imageSmoothingQuality = "high"; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height).data.buffer, id = ++n; return new Promise<Read>((ok, no) => { wait.set(id, { ok, no }); w.postMessage({ id, w: c.width, h: c.height, rgba: d, specs }, [d]); }); }, close: () => w.terminate() };
}
export async function jpeg(s: Read["sheet"]): Promise<string> {
  const c = document.createElement("canvas"); c.width = s.w; c.height = s.h; const x = c.getContext("2d")!, m = x.createImageData(s.w, s.h), d = new Uint8Array(s.d); for (let i = 0, j = 0; i < d.length; i++, j += 4) { m.data[j] = m.data[j + 1] = m.data[j + 2] = d[i]; m.data[j + 3] = 255; } x.putImageData(m, 0, 0);
  const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.72)); if (!b) throw new Error("Görüntü hazırlanamadı."); return new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(",")[1]); f.onerror = () => no(new Error("Görüntü hazırlanamadı.")); f.readAsDataURL(b); });
}
export interface Sheet { name: string; src: CanvasImageSource; w: number; h: number }
/** Fotoğrafları ve tarayıcıdan çıkan çok sayfalı PDF'leri sayfa sayfa verir. */
export async function* pages(files: File[], fail: (name: string, m: string) => void): AsyncGenerator<Sheet> {
  for (const f of files) {
    if (f.size > 60 * 1048576) { fail(f.name, "Dosya 60 MB'tan büyük."); continue; }
    if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs"); pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs"; let doc; try { doc = await pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()), wasmUrl: "/pdfjs/wasm/", verbosity: 0 }).promise; } catch { fail(f.name, "PDF açılamadı. Parolalı ya da bozuk olabilir."); continue; }
      for (let i = 1; i <= doc.numPages; i++) { const name = `${f.name}, sayfa ${i}`; try { const p = await doc.getPage(i), v0 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: 1800 / Math.max(v0.width, v0.height) }), c = document.createElement("canvas"); c.width = v.width; c.height = v.height; /* "print": sekme arka plandayken de çizer */ await p.render({ canvas: c, viewport: v, intent: "print" }).promise; p.cleanup(); yield { name, src: c, w: c.width, h: c.height }; } catch { fail(name, "Sayfa açılamadı."); } }
      await doc.loadingTask.destroy();
    } else { let b: ImageBitmap; try { b = await createImageBitmap(f); } catch { fail(f.name, "Görüntü açılamadı. JPG, PNG, WEBP ya da PDF seçin."); continue; } yield { name: f.name, src: b, w: b.width, h: b.height }; b.close(); }
  }
}
