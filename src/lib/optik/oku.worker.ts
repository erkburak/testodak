import type { FormSpec } from "./form";
import { readForm, ReadError, rectify, toGray } from "./oku";
self.onmessage = (e: MessageEvent<{ id: number; w: number; h: number; rgba: ArrayBuffer; specs: FormSpec[] }>) => {
  const { id, w, h, rgba, specs } = e.data, post = (m: unknown, t: Transferable[] = []) => (self as unknown as Worker).postMessage(m, t);
  try { const g = toGray(new Uint8ClampedArray(rgba), w, h), { reading, pose } = readForm(g, specs), r = rectify(g, pose.t, 5); post({ id, reading, sheet: { w: r.w, h: r.h, d: r.d.buffer } }, [r.d.buffer as ArrayBuffer]); }
  catch (x) { post({ id, code: x instanceof ReadError ? x.code : "hata", error: x instanceof ReadError ? x.message : "Görüntü işlenemedi." }); }
};
