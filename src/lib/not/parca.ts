"use client";
import { K, kodla, type Kirpim } from "../kirp/belge";
import { buildInk, tightBox } from "../pdf/ink";
import { upload } from "../istemci";
import { satirBosluklari } from "./kesim";
import type { Blok, CerceveTur } from "./model";
import type { Box } from "../pdf/types";
type Ham = Omit<Kirpim, "box">;
/** Öğretmenin sayfadan işaretlediği parça. ham değişmez; son, numarası silinmiş ve yeniden daraltılmış hâlidir. */
export interface Parca { id: string; t: "parca"; ham: Ham; sil: boolean; son: Islenmis; kutu: CerceveTur | ""; label: string; parts: { doc: string; page: number; box: Box }[] }
export interface AraBaslik { id: string; t: "baslik"; seviye: 1 | 2; metin: string }
export type Oge = Parca | AraBaslik;
export interface Islenmis { blob: Blob; w: number; h: number; kesim: number[] }
/** Soru numarasını zeminin rengiyle kapatır, solda açılan boşluğu kırpar ve satır aralarını bulur. */
export async function isle(p: Ham, sil: boolean): Promise<Islenmis> {
  const im = await createImageBitmap(p.blob), W = im.width, H = im.height, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", { willReadFrequently: true })!; g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.drawImage(im, 0, 0); im.close();
  const k = W / (p.w / K); let blob = p.blob, son = c;
  if (sil && p.num) {
    const x = Math.floor(p.num.x * W), y = Math.floor(p.num.y * H), w = Math.min(W - x, Math.ceil(p.num.w * W)), h = Math.min(H - y, Math.ceil(p.num.h * H)); if (w > 0 && h > 0) { const px = g.getImageData(x, y, w, h).data, m = new Map<number, number>(); for (let i = 0; i < px.length; i += 4) { const r = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2]; m.set(r, (m.get(r) ?? 0) + 1); } const r = [...m].sort((a, b) => b[1] - a[1])[0][0]; g.fillStyle = `#${r.toString(16).padStart(6, "0")}`; g.fillRect(x, y, w, h); }
    const t = tightBox(buildInk(g.getImageData(0, 0, W, H).data, W, H, W / k, H / k), { x: 0, y: 0, w: W / k, h: H / k });
    if (t && t.w > 4 && t.h > 4) { const x0 = Math.max(0, Math.round((t.x - 4) * k)), y0 = Math.max(0, Math.round((t.y - 4) * k)), x1 = Math.min(W, Math.round((t.x + t.w + 4) * k)), y1 = Math.min(H, Math.round((t.y + t.h + 4) * k)); son = document.createElement("canvas"); son.width = x1 - x0; son.height = y1 - y0; son.getContext("2d", { willReadFrequently: true })!.drawImage(c, -x0, -y0); }
    blob = await kodla(son);
  }
  const w = son.width, h = son.height, ink = buildInk(son.getContext("2d")!.getImageData(0, 0, w, h).data, w, h, w / k, h / k);
  return { blob, w: Math.max(1, Math.round((w / k) * K)), h: Math.max(1, Math.round((h / k) * K)), kesim: satirBosluklari(ink) };
}
/** Öğeleri hesaba yükler ve ders notu bölümlerine çevirir. */
export async function bloklara(l: Oge[], on: (m: string) => void): Promise<Blok[]> {
  const yol = new Map<string, string>(), q = l.filter((x): x is Parca => x.t === "parca"), T = q.length; let n = 0;
  const is = async () => { for (let p = q.shift(); p; p = q.shift()) { const b = p.son.blob; yol.set(p.id, await upload(new File([b], b.type === "image/png" ? "parca.png" : "parca.jpg", { type: b.type }), { images: true })); on(`Parçalar kaydediliyor (${++n}/${T})`); } }; await Promise.all([is(), is(), is(), is()]);
  return l.flatMap((o): Blok[] => { const id = crypto.randomUUID().slice(0, 8); if (o.t === "baslik") return o.metin.trim() ? [{ id, t: "baslik", seviye: o.seviye, metin: o.metin.trim() }] : [];
    // Yazı kaynaktakinden biraz büyük basılır, sayfa genişliğini aşmaz.
    const { w, h, kesim } = o.son, en = Math.max(10, Math.min(100, Math.round(((w / K) * 1.2 * 100) / 488))); return [{ id, t: "gorsel", path: yol.get(o.id)!, w, h, en, hiza: "sol", aciklama: "", ...(o.ham.body ? { metin: o.ham.body } : {}), ...(kesim.length ? { kesim } : {}), ...(o.kutu ? { kutu: o.kutu } : {}) }]; });
}
