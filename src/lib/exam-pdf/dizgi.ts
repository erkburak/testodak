import "server-only";
import svgToPdf from "svg-to-pdfkit";
import { parseMarkup } from "../markup";
import { texToSvg } from "./math";
/** ust ve alt: parçanın kendi içindeki boşluk (pt). Soru aralığı kâğıtta yazıdan yazıya ölçülsün diye düşülür. */
export interface Piece { h: number; draw: (x: number, y: number) => void; ust?: number; alt?: number; bos?: boolean }
type Doc = PDFKit.PDFDocument;
/** Sınav ve ders notu PDF'lerinin ortak yazı dizgisi: satır bölme, kalın yazı ve satır içi formül. */
export function dizgi(doc: Doc, font: string, Z: number) {
  const fn = (bold: boolean, f: string = font) => (bold ? f + "-B" : f);
  type Run = { w: number; up: number; dn: number; sp: boolean; ink?: () => [number, number]; draw: (x: number, base: number) => void };
  /** Yazının taban çizgisinin üstünde ve altında gerçekten boyanan yükseklik. */
  const boya = (f: string, t: string, z: number): [number, number] => { doc.font(f); const g = (doc as unknown as { _font: { font: { unitsPerEm: number; layout(t: string): { glyphs: { bbox: { minY: number; maxY: number } }[] } } } })._font.font, l = g.layout(t).glyphs.filter((k) => Number.isFinite(k.bbox.maxY)); return l.length ? [(Math.max(...l.map((k) => k.bbox.maxY)) / g.unitsPerEm) * z, (-Math.min(...l.map((k) => k.bbox.minY)) / g.unitsPerEm) * z] : [0, 0]; };
  const has = (f: string, cp: number) => { doc.font(f); return (doc as unknown as { _font: { font: { hasGlyphForCodePoint(n: number): boolean } } })._font.font.hasGlyphForCodePoint(cp); };
  const math = (tex: string, z: number, color = "#000"): Run | null => { const m = texToSvg(tex); if (!m) return null; const svg = color === "#000" ? m.svg : m.svg.replaceAll("#000", color); const k = z * 1.06, w = m.w * k, h = m.h * k, d = m.depth * k; return { w: w + 1, up: h - d, dn: d, sp: false, draw: (x, base) => svgToPdf(doc, svg, x, base - (h - d), { width: w, height: h, assumePt: true, fontCallback: () => "NotoSans" }) }; };
  const word = (t: string, bold: boolean, z: number, color: string): Run[] => {
    const parts: { f: string; t: string; m: boolean }[] = [];
    for (const c of t) { const cp = c.codePointAt(0)!, f = has(fn(bold), cp) ? fn(bold) : has(fn(bold, "NotoSans"), cp) ? fn(bold, "NotoSans") : null, l = parts.at(-1); if (l && !l.m && l.f === f) l.t += c; else parts.push({ f: f ?? "", t: c, m: !f }); }
    return parts.flatMap((p) => { if (p.m) { const r = math(p.t, z, color); return r ? [r] : []; } const w = doc.font(p.f).fontSize(z).widthOfString(p.t); return [{ w, up: z * 0.8, dn: z * 0.22, sp: false, ink: () => boya(p.f, p.t, z), draw: (x: number, base: number) => { doc.font(p.f).fontSize(z).fillColor(color).text(p.t, x, base, { lineBreak: false, baseline: "alphabetic" }); } }]; });
  };
  /** Metni verilen genişlikte satırlara böler; formüller satır içinde gerçek ölçüsüyle yer alır. */
  function inline(src: string, width: number, o: { z?: number; bold?: boolean; align?: "left" | "center" | "right"; color?: string } = {}): Piece[] {
    const z = o.z ?? Z, lines: Run[][] = [[]], color = o.color ?? "#000"; let x = 0; const space = doc.font(fn(false)).fontSize(z).widthOfString(" ");
    let pend = 0; // Bekleyen boşluk genişliği; boşluk yoksa parçalar birbirinden ayrılmaz.
    let unit: Run[] = [];
    const flush = () => {
      if (!unit.length) return; let w = unit.reduce((n, r) => n + r.w, 0);
      if (x > 0 && x + pend + w > width) { lines.push([]); x = 0; pend = 0; }
      if (pend && x > 0) { lines.at(-1)!.push({ w: pend, up: 0, dn: 0, sp: true, draw() {} }); x += pend; } pend = 0;
      for (const r of unit) { if (x > 0 && x + r.w > width && w > width) { lines.push([]); x = 0; } lines.at(-1)!.push(r); x += r.w; w -= r.w; } unit = [];
    };
    for (const t of parseMarkup(src)) {
      if (t.t === "br") { flush(); lines.push([]); x = 0; pend = 0; }
      else if (t.t === "math") { const r = math(t.v, z, color); unit.push(...(r ? [r] : word(t.v, false, z, color))); }
      else for (const p of t.v.split(/([ \t]+)/)) { if (!p) continue; if (/^[ \t]+$/.test(p)) { flush(); pend = space; } else if (doc.font(fn(t.b || !!o.bold)).fontSize(z).widthOfString(p) > width) for (const c of p) { unit.push(...word(c, t.b || !!o.bold, z, color)); flush(); } else unit.push(...word(p, t.b || !!o.bold, z, color)); }
    }
    flush(); while (lines.length > 1 && !lines.at(-1)!.length) lines.pop();
    return lines.map((l) => { const up = Math.max(z * 0.86, ...l.map((r) => r.up)), dn = Math.max(z * 0.24, ...l.map((r) => r.dn)), lw = l.reduce((n, r) => n + r.w, 0), ink = l.filter((r) => !r.sp).map((r) => r.ink?.() ?? [r.up, r.dn]); return { h: l.length ? up + dn + z * 0.26 : z * 0.6, bos: !l.length, ust: z * 0.13 + up - Math.max(0, ...ink.map((k) => k[0])), alt: z * 0.13 + dn - Math.max(0, ...ink.map((k) => k[1])), draw: (x0, y) => { let cx = x0 + (o.align === "center" ? (width - lw) / 2 : o.align === "right" ? width - lw : 0); for (const r of l) { r.draw(cx, y + up + z * 0.13); cx += r.w; } } }; });
  }
  const sum = (p: Piece[]) => p.reduce((n, x) => n + x.h, 0), gap = (h: number): Piece => ({ h, bos: true, draw() {} }), paint = (p: Piece[], x: number, y: number) => { for (const k of p) { k.draw(x, y); y += k.h; } };
  const indent = (p: Piece[], d: number): Piece[] => p.map((k) => ({ ...k, draw: (x, y) => k.draw(x + d, y) }));
  const ustBos = (p: Piece[]) => { let n = 0, m = Infinity; /* yüksekliği 0 olan parça soru numarasıdır, yanındaki içerikle aynı hizada başlar */ for (const k of p) { if (!k.h) { if (k.ust !== undefined) m = Math.min(m, n + k.ust); continue; } if (!k.bos) return Math.min(m, n + (k.ust ?? 0)); n += k.h; } return m === Infinity ? 0 : m; }, altBos = (p: Piece[]) => { let n = 0; for (const k of [...p].reverse()) { if (!k.h) continue; if (!k.bos) return n + (k.alt ?? 0); n += k.h; } return 0; };
  const glue = (p: Piece[]): Piece => ({ h: sum(p), draw: (x, y) => paint(p, x, y) });
  return { fn, math, inline, sum, gap, paint, indent, glue, ustBos, altBos };
}
