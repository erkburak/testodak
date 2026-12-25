"use client";
import { buildInk, tightBox } from "../pdf/ink";
import { filigranKatmani, K, kodla, type Belge } from "./belge";
import type { Box } from "../pdf/types";
import type { NumBox } from "../pdf/numara";
import { aile, type FontAdi } from "./yazitipi";
/* Soru düzenlemesi katman katmandır: kırpılan görsel (ham) hiç değişmez, silgi ve yazılar üstüne konur. Ölçü birimi 220 dpi pikseldir. */
export interface Yazi { id: string; x: number; y: number; metin: string; font: FontAdi; /** punto */ boy: number; kalin: boolean; italik: boolean; renk: string; zemin: boolean }
export interface Cizgi { n: number[]; kal: number; renk: string }
export interface Kat { ham: Blob; taban: Blob; w: number; h: number; cizgiler: Cizgi[]; yazilar: Yazi[]; ust: number; alt: number; num: Box | null; temiz: boolean }
export interface Duzenli { blob: Blob; w: number; h: number; num: NumBox | null; kat?: Kat }
export const katAc = (q: Duzenli): Kat => q.kat ?? { ham: q.blob, taban: q.blob, w: q.w, h: q.h, cizgiler: [], yazilar: [], ust: 0, alt: 0, num: q.num && { x: q.num.x * q.w, y: q.num.y * q.h, w: q.num.w * q.w, h: q.num.h * q.h }, temiz: false };
const SATIR = 1.4, fontu = (y: Yazi, k: number) => `${y.italik ? "italic " : ""}${y.kalin ? 700 : 400} ${y.boy * K * k}px ${aile(y.font)}`; let olcek: CanvasRenderingContext2D | null = null;
export const satirBoyu = (y: Yazi) => y.boy * K * SATIR;
export function olc(y: Yazi) { olcek ??= document.createElement("canvas").getContext("2d")!; olcek.font = fontu(y, 1); const l = y.metin.split("\n"); return { w: Math.max(...l.map((s) => olcek!.measureText(s).width)), h: l.length * satirBoyu(y) }; }
/** Yazı tipi inmeden ölçüm ve çizim yedek yazı tipiyle yapılırdı. */
export const fontYukle = (y: Pick<Yazi, "font" | "kalin" | "italik">, metin = "") => document.fonts.load(`${y.italik ? "italic " : ""}${y.kalin ? 700 : 400} 20px ${aile(y.font)}`, `aĞğİıŞş${metin}`).catch(() => []);
/** Yazı görselin sağına ya da altına taşarsa kâğıt o yönde büyür. */
export function alan(d: Kat) { let w = d.w, h = d.h + d.alt; for (const y of d.yazilar) { if (!y.metin.trim()) continue; const o = olc(y); w = Math.max(w, y.x + o.w + 6); h = Math.max(h, y.y + o.h + 4); } return { w: Math.ceil(w), h: Math.ceil(h + d.ust) }; }
export function cizgiCiz(g: CanvasRenderingContext2D, c: Cizgi, k: number, ust: number) { g.strokeStyle = g.fillStyle = c.renk; g.lineWidth = c.kal * k; g.lineCap = g.lineJoin = "round"; g.beginPath(); if (c.n.length < 3) { g.arc(c.n[0] * k, (c.n[1] + ust) * k, (c.kal * k) / 2, 0, 7); g.fill(); return; } g.moveTo(c.n[0] * k, (c.n[1] + ust) * k); for (let i = 2; i < c.n.length; i += 2) g.lineTo(c.n[i] * k, (c.n[i + 1] + ust) * k); g.stroke(); }
/** Görseli ve silgi izlerini çizer; yazılar ekranda ayrı durduğu için burada yoktur. */
export function zeminCiz(c: HTMLCanvasElement, im: ImageBitmap, d: Kat, a: { w: number; h: number }) { const k = im.width / d.w; c.width = Math.round(a.w * k); c.height = Math.round(a.h * k); const g = c.getContext("2d", { willReadFrequently: true })!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, Math.round(d.ust * k), im.width, Math.round(d.h * k)); for (const x of d.cizgiler) cizgiCiz(g, x, k, d.ust); return { g, k }; }
/** Katmanları tek görselde birleştirir; silinen kenarda kalan boşluğu atar ki soru aralığı kâğıtta doğru çıksın. */
export async function birlestir(d: Kat): Promise<Duzenli> {
  const yazilar = d.yazilar.filter((y) => y.metin.trim()), kat = { ...d, yazilar }; await Promise.all(yazilar.map((y) => fontYukle(y, y.metin))); const im = await createImageBitmap(d.taban), c = document.createElement("canvas"), a = alan(kat), { g, k } = zeminCiz(c, im, kat, a); im.close();
  for (const y of yazilar) { g.font = fontu(y, k); const l = y.metin.split("\n"), lh = satirBoyu(y) * k, x = y.x * k, y0 = (y.y + d.ust) * k; if (y.zemin) { const o = olc(y); g.fillStyle = "#fff"; g.fillRect(x - 2 * k, y0, (o.w + 4) * k, o.h * k); } g.fillStyle = y.renk; const m = g.measureText("x"), as = m.fontBoundingBoxAscent, de = m.fontBoundingBoxDescent; l.forEach((s, i) => g.fillText(s, x, y0 + i * lh + (lh - as - de) / 2 + as)); }
  let x0 = 0, y0 = 0, x1 = c.width, y1 = c.height;
  if (d.cizgiler.length || d.temiz) { const W = c.width / k / K, H = c.height / k / K, t = tightBox(buildInk(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, W, H), { x: 0, y: 0, w: W, h: H }); if (t && t.w > 4 && t.h > 4) { const s = k * K; x0 = Math.max(0, Math.floor((t.x - 4) * s)); x1 = Math.min(c.width, Math.ceil((t.x + t.w + 4) * s)); if (!d.ust) y0 = Math.max(0, Math.floor((t.y - 4) * s)); if (!d.alt) y1 = Math.min(c.height, Math.ceil((t.y + t.h + 4) * s)); } }
  let son = c; if (x0 || y0 || x1 < c.width || y1 < c.height) { son = document.createElement("canvas"); son.width = x1 - x0; son.height = y1 - y0; son.getContext("2d")!.drawImage(c, -x0, -y0); }
  const s = (v: number) => Math.max(0, Math.min(1, v)), n = d.num && { x: s((d.num.x * k - x0) / son.width), y: s(((d.num.y + d.ust) * k - y0) / son.height), x2: s(((d.num.x + d.num.w) * k - x0) / son.width), y2: s(((d.num.y + d.num.h + d.ust) * k - y0) / son.height) };
  return { blob: await kodla(son), w: Math.max(1, Math.round(son.width / k)), h: Math.max(1, Math.round(son.height / k)), num: n && n.x2 > n.x && n.y2 > n.y ? { x: n.x, y: n.y, w: n.x2 - n.x, h: n.y2 - n.y } : null, kat };
}
/** Silginin değdiği yerin zemin rengi: çevredeki en sık renk. Gölgeli tablo hücresinde beyaz leke bırakmaz. */
export function zeminRengi(g: CanvasRenderingContext2D, x: number, y: number, r: number) { const x0 = Math.max(0, Math.floor(x - r)), y0 = Math.max(0, Math.floor(y - r)), w = Math.min(g.canvas.width - x0, Math.ceil(r * 2)), h = Math.min(g.canvas.height - y0, Math.ceil(r * 2)); if (w < 1 || h < 1) return "#ffffff"; const px = g.getImageData(x0, y0, w, h).data, m = new Map<number, number>(); let b = 0xffffff, n = 0; for (let i = 0; i < px.length; i += 4) { const c = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2], v = (m.get(c) ?? 0) + 1; m.set(c, v); if (v > n) { n = v; b = c; } } return `#${b.toString(16).padStart(6, "0")}`; }
/** Sunucuya giden görsel 4 MB'ı aşmasın. */
const kucult = async (b: Blob, sinir: number) => { if (b.size <= sinir) return b; const im = await createImageBitmap(b), c = document.createElement("canvas"); c.width = im.width; c.height = im.height; c.getContext("2d")!.drawImage(im, 0, 0); im.close(); return new Promise<Blob>((r) => c.toBlob((x) => r(x ?? b), "image/jpeg", 0.88)); };
/** Filigranı siler; bulunamazsa null döner. nokta (0–1): öğretmenin dokunduğu tondaki baskı silinir. */
export async function filigranTemizle(d: Kat, kaynak: { docs: Belge[]; parts: { doc: string; page: number; box: Box }[]; ortak?: boolean } | null, nokta?: { x: number; y: number }): Promise<Blob | null> {
  const gorsel = await kucult(d.taban, 2_800_000), f = new FormData(); f.set("gorsel", gorsel); if (nokta) { f.set("x", String(nokta.x)); f.set("y", String(nokta.y)); return gonder(f); }
  // Önce sorunun kendisine bakılır; bulunamazsa ya da öğretmen yeniden ararsa kitapçığın öbür sayfalarıyla karşılaştırılır.
  const ilk = d.temiz ? null : await gonder(f); if (ilk || !kaynak || kaynak.ortak) return ilk ?? (d.temiz ? gonder(f) : null);
  const k = await filigranKatmani(kaynak.docs, kaynak.parts, d.w, d.h).catch(() => null); if (k && k.size < 1_300_000) f.set("katman", k); else if (!d.temiz) return null; return gonder(f);
}
async function gonder(f: FormData): Promise<Blob | null> {
  let r: Response; try { r = await fetch("/api/kirp/filigran", { method: "POST", body: f }); } catch { throw new Error("Bağlantı kurulamadı. İnternetinizi kontrol edin."); }
  if (r.ok && r.headers.get("content-type")?.startsWith("image/")) return r.blob(); const j = await r.json().catch(() => null); if (!r.ok) throw new Error(j?.hata ?? "Filigran silinemedi. Tekrar deneyin."); return null;
}
