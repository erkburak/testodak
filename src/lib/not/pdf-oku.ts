import type { PDFPageProxy } from "pdfjs-dist";
import type { Box } from "../pdf/types";
import type { Kelime } from "./cikar";
type Matris = number[];
/** PDF sayfasının gömülü metnini yeri, boyu ve kalınlığıyla okur. Tarayıcıda ve testlerde aynı kod çalışır. */
export async function sayfaKelimeleri(p: PDFPageProxy, transform: (a: Matris, b: Matris) => Matris): Promise<{ words: Kelime[]; dikey: Box[] }> {
  const vp = p.getViewport({ scale: 1 }), tc = await p.getTextContent(), kalin = new Map<string, boolean>(), words: Kelime[] = [], dikey: Box[] = [];
  const kalinMi = (f: string) => { if (!kalin.has(f)) { let ad = ""; try { ad = (p.commonObjs.get(f) as { name?: string } | null)?.name ?? ""; } catch { /* yazı tipi henüz yüklenmedi */ } kalin.set(f, /bold|black|heavy|semib|demi|extrab/i.test(ad)); } return kalin.get(f)!; };
  for (const it of tc.items) {
    if (!("str" in it) || !it.str.trim()) continue; const m = transform(vp.transform, it.transform), h = Math.hypot(m[2], m[3]) || it.height || 10;
    if (Math.abs(m[1]) > Math.abs(m[0]) * 0.2) { dikey.push({ x: m[4] - h, y: m[1] < 0 ? m[5] - it.width : m[5], w: h * 1.2, h: it.width }); continue; }
    words.push({ text: it.str, box: { x: m[4], y: m[5] - h * 0.8, w: it.width, h }, kalin: kalinMi(it.fontName) });
  }
  return { words, dikey };
}
export const bozukMu = (w: { text: string }[]) => { const s = w.map((k) => k.text).join(""); return s.length < 40 || (s.match(/[\uE000-\uF8FF\uFFFD\u0000-\u0008]/g) ?? []).length / s.length > 0.3; };
