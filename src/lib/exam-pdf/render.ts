import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import svgToPdf from "svg-to-pdfkit";
import { rng, shuffle } from "../booklet";
import { CHART_H, CHART_W, chartSvg } from "../chart";
import { parseMarkup } from "../markup";
import { alanlar, satirlar, satirMetni, type ExamSettings } from "../sinav";
import { LABELS, type Question } from "../soru";
import { texToSvg } from "./math";
export interface PdfItem { q: Question; points: number; optionOrder: string; answer: string }
export interface PdfExam { title: string; grade: number | null; subject: string | null; duration: number | null; settings: ExamSettings; items: PdfItem[]; booklet?: string; images: Map<string, Buffer>; logo?: Buffer | null; brand: boolean; mode: "sinav" | "anahtar" }
interface Piece { h: number; draw: (x: number, y: number) => void }
const MM = { A4: [595.28, 841.89], A5: [419.53, 595.28] } as const, DPI = 220;
/** Eşleştirmede sağ sütunun karışık sırası; aynı soru her baskıda aynı sırayı alır. */
export function matchOrder(q: Pick<Question, "id" | "extra">) { const n = q.extra.eslestirme?.length ?? 0; return shuffle(Array.from({ length: n }, (_, i) => i), rng([...q.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7))); }
export function keyText(i: Pick<PdfItem, "q" | "answer">) { if (i.q.type !== "eslestirme") return i.answer || "—"; const o = matchOrder(i.q); return o.map((_, k) => `${k + 1}-${"abcdefghij"[o.indexOf(k)]}`).join(", "); }

export async function renderExam(e: PdfExam): Promise<Buffer> {
  const s = e.settings, [a, b] = MM[s.kagit], [W, H] = s.yon === "dikey" ? [a, b] : [b, a], M = Math.min(s.kenar, W / 6);
  const doc = new PDFDocument({ size: [W, H], margin: 0, autoFirstPage: false, bufferPages: true, info: { Title: e.title, Author: s.ogretmen || "Testodak", Creator: "Testodak" } });
  const chunks: Buffer[] = [], end = new Promise<Buffer>((ok, no) => { doc.on("data", (c) => chunks.push(c)); doc.on("end", () => ok(Buffer.concat(chunks))); doc.on("error", no); });
  const dir = path.join(process.cwd(), "assets/fonts"); for (const f of new Set([s.font, "NotoSans"])) { doc.registerFont(f, path.join(dir, `${f}_400Regular.ttf`)); doc.registerFont(f + "-B", path.join(dir, `${f}_700Bold.ttf`)); }
  const Z = s.punto, fn = (bold: boolean, f: string = s.font) => (bold ? f + "-B" : f);
  type Run = { w: number; up: number; dn: number; sp: boolean; draw: (x: number, base: number) => void };
  const has = (f: string, cp: number) => { doc.font(f); return (doc as unknown as { _font: { font: { hasGlyphForCodePoint(n: number): boolean } } })._font.font.hasGlyphForCodePoint(cp); };
  const math = (tex: string, z: number): Run | null => { const m = texToSvg(tex); if (!m) return null; const k = z * 1.06, w = m.w * k, h = m.h * k, d = m.depth * k; return { w: w + 1, up: h - d, dn: d, sp: false, draw: (x, base) => svgToPdf(doc, m.svg, x, base - (h - d), { width: w, height: h, assumePt: true, fontCallback: () => "NotoSans" }) }; };
  const word = (t: string, bold: boolean, z: number, color: string): Run[] => {
    const parts: { f: string; t: string; m: boolean }[] = [];
    for (const c of t) { const cp = c.codePointAt(0)!, f = has(fn(bold), cp) ? fn(bold) : has(fn(bold, "NotoSans"), cp) ? fn(bold, "NotoSans") : null, l = parts.at(-1); if (l && !l.m && l.f === f) l.t += c; else parts.push({ f: f ?? "", t: c, m: !f }); }
    return parts.flatMap((p) => { if (p.m) { const r = math(p.t, z); return r ? [r] : []; } const w = doc.font(p.f).fontSize(z).widthOfString(p.t); return [{ w, up: z * 0.8, dn: z * 0.22, sp: false, draw: (x: number, base: number) => { doc.font(p.f).fontSize(z).fillColor(color).text(p.t, x, base, { lineBreak: false, baseline: "alphabetic" }); } }]; });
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
      else if (t.t === "math") { const r = math(t.v, z); unit.push(...(r ? [r] : word(t.v, false, z, color))); }
      else for (const p of t.v.split(/([ \t]+)/)) { if (!p) continue; if (/^[ \t]+$/.test(p)) { flush(); pend = space; } else if (doc.font(fn(t.b || !!o.bold)).fontSize(z).widthOfString(p) > width) for (const c of p) { unit.push(...word(c, t.b || !!o.bold, z, color)); flush(); } else unit.push(...word(p, t.b || !!o.bold, z, color)); }
    }
    flush(); while (lines.length > 1 && !lines.at(-1)!.length) lines.pop();
    return lines.map((l) => { const up = Math.max(z * 0.86, ...l.map((r) => r.up)), dn = Math.max(z * 0.24, ...l.map((r) => r.dn)), lw = l.reduce((n, r) => n + r.w, 0); return { h: l.length ? up + dn + z * 0.26 : z * 0.6, draw: (x0, y) => { let cx = x0 + (o.align === "center" ? (width - lw) / 2 : o.align === "right" ? width - lw : 0); for (const r of l) { r.draw(cx, y + up + z * 0.13); cx += r.w; } } }; });
  }
  const sum = (p: Piece[]) => p.reduce((n, x) => n + x.h, 0), gap = (h: number): Piece => ({ h, draw() {} }), paint = (p: Piece[], x: number, y: number) => { for (const k of p) { k.draw(x, y); y += k.h; } };
  const indent = (p: Piece[], d: number): Piece[] => p.map((k) => ({ h: k.h, draw: (x, y) => k.draw(x + d, y) }));
  const glue = (p: Piece[]): Piece => ({ h: sum(p), draw: (x, y) => paint(p, x, y) });
  function table(rows: string[][], width: number, head = true): Piece[] {
    const n = rows[0].length, z = Z * 0.92, pad = 4, nat = Array.from({ length: n }, (_, c) => Math.min(width * 0.6, Math.max(...rows.map((r) => doc.font(fn(true)).fontSize(z).widthOfString(r[c] || " "))) + pad * 2 + 4)), tot = nat.reduce((x, y) => x + y, 0), cw = tot > width ? nat.map((w) => (w / tot) * width) : nat;
    return rows.map((r, i) => { const cells = r.map((c, k) => inline(c, cw[k] - pad * 2, { z, bold: head && i === 0, align: "center" })), h = Math.max(...cells.map(sum)) + pad * 2; return { h, draw: (x, y) => { let cx = x; cells.forEach((c, k) => { if (head && i === 0) doc.rect(cx, y, cw[k], h).fill("#eeeeee"); doc.lineWidth(0.6).strokeColor("#444").rect(cx, y, cw[k], h).stroke(); paint(c, cx + pad, y + (h - sum(c)) / 2); cx += cw[k]; }); } }; });
  }
  function image(p: string, wpx: number, hpx: number, width: number, maxH: number, num?: { box: { x: number; y: number; w: number; h: number }; text: string }): Piece {
    const k = Math.min(1, width / ((wpx * 72) / DPI), maxH / ((hpx * 72) / DPI)), w = ((wpx * 72) / DPI) * k, h = ((hpx * 72) / DPI) * k, d = e.images.get(p);
    return { h, draw: (x, y) => { if (!d) return; doc.image(d, x, y, { width: w, height: h }); if (num) { const q = num.box, bh = q.h * h; doc.rect(x + q.x * w, y + q.y * h, q.w * w, bh).fill("#fff"); let z = bh * 0.72; const tw = doc.font(fn(true, "NotoSans")).fontSize(z).widthOfString(num.text), room = q.w * w + 1; if (tw > room) z *= room / tw; doc.fontSize(z).fillColor("#000").text(num.text, x + q.x * w, y + q.y * h + bh * 0.76, { lineBreak: false, baseline: "alphabetic" }); } } };
  }
  function options(it: PdfItem, width: number): Piece[] {
    const by = new Map(it.q.options.map((o) => [o.label as string, o.body])), order = [...(it.optionOrder || it.q.options.map((o) => o.label).join(""))].filter((l) => by.has(l)); if (!order.length) return [];
    const lw = doc.font(fn(true)).fontSize(Z).widthOfString("D) ") + 1, g = 8, fit = (c: number) => { const w = (width - g * (c - 1)) / c - lw; return order.every((l) => { const p = parseMarkup(by.get(l)!); if (p.some((t) => t.t === "br")) return false; const one = inline(by.get(l)!, 1e5); return one.length === 1 && lineW(by.get(l)!) <= w; }); };
    const lineW = (t: string) => { let n = 0; for (const k of parseMarkup(t)) n += k.t === "math" ? math(k.v, Z)?.w ?? 0 : k.t === "text" ? doc.font(fn(k.b)).fontSize(Z).widthOfString(k.v) : 0; return n; };
    const c = fit(order.length) ? order.length : order.length > 3 && fit(2) ? 2 : 1, cw = (width - g * (c - 1)) / c, out: Piece[] = [];
    for (let i = 0; i < order.length; i += c) { const cells = order.slice(i, i + c).map((l, k) => ({ l: LABELS[i + k], p: inline(by.get(l)!, cw - lw) })), h = Math.max(...cells.map((x) => sum(x.p))); out.push({ h: h + 1.5, draw: (x, y) => cells.forEach((x1, k) => { const cx = x + k * (cw + g); paint(inline(`**${x1.l})**`, lw + 4), cx, y + Math.max(0, x1.p[0].h - Z * 1.36) / 2); paint(x1.p, cx + lw, y); }) }); }
    return out;
  }
  const rule = (h: number, w: number): Piece => ({ h, draw: (x, y) => { doc.moveTo(x, y + h - 2).lineTo(x + w, y + h - 2).lineWidth(0.4).strokeColor("#999").dash(1.5, { space: 2 }).stroke().undash(); } });
  const cols = Math.min(s.sutun, W < 450 ? 2 : 3), G = cols > 1 ? 22 : 0, colW = (W - 2 * M - G * (cols - 1)) / cols, brand = e.brand, top0 = M + (s.ustBilgi || e.booklet ? 14 : 0), bottom = H - M - (s.sayfaNo || s.altBilgi || brand ? 14 : 0), fullH = bottom - top0;
  function question(it: PdfItem, n: number, maxH: number): Piece[] {
    const { q } = it, num = `${n}.`, orig = q.images.filter((i) => i.kind === "orijinal"), more = q.images.filter((i) => i.kind === "ek"), pts = s.puanGoster && it.points > 0 ? ` (${it.points.toLocaleString("tr-TR")} puan)` : "", d = Math.max(16, doc.font(fn(true)).fontSize(Z).widthOfString(num + " ") + 2), w = colW - d;
    const label = (h: number): Piece => ({ h: 0, draw: (x, y) => paint(inline(`**${num}**`, 60), x, y + h) });
    if (q.use_image && orig.length) {
      const box = q.extra.numara; if (!s.numaraYenile) return [...orig.map((i) => image(i.path, i.width, i.height, colW, maxH - 16)), ...(pts ? inline(pts.trim(), colW, { z: Z * 0.85, color: "#444" }) : [])];
      return box ? [...orig.map((i, k) => image(i.path, i.width, i.height, colW, (maxH - 16) / orig.length, k ? undefined : { box, text: num })), ...(pts ? inline(pts.trim(), colW, { z: Z * 0.85, color: "#444" }) : [])] : [label(0), ...indent([...orig.map((i) => image(i.path, i.width, i.height, w, (maxH - 16) / orig.length)), ...(pts ? inline(pts.trim(), w, { z: Z * 0.85, color: "#444" }) : [])], d)];
    }
    const bodyP = inline(q.body + pts, w), p: Piece[] = [label(Math.max(0, (bodyP[0]?.h ?? 0) - Z * 1.36) / 2), ...bodyP];
    for (const i of more) p.push(gap(5), image(i.path, i.width, i.height, w, maxH * 0.6), gap(3));
    if (q.extra.tablo) p.push(gap(5), glue(table(q.extra.tablo, w)), gap(4));
    if (q.extra.grafik) { const k = Math.min(1, w / CHART_W), g = q.extra.grafik; p.push(gap(4), { h: CHART_H * k, draw: (x, y) => svgToPdf(doc, chartSvg(g).replace(/ width="\d+" height="\d+"/, ""), x, y, { width: CHART_W * k, height: CHART_H * k, assumePt: true, fontCallback: (_f: string, bold: boolean) => fn(bold, "NotoSans") }) }, gap(3)); }
    if (q.type === "coktan_secmeli") p.push(gap(3), ...options(it, w));
    if (q.type === "dogru_yanlis") p.push(gap(3), ...inline("(\u00a0\u00a0\u00a0) Doğru\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0 (\u00a0\u00a0\u00a0) Yanlış", w));
    if (q.type === "kisa_cevap") p.push(rule(Z * 2, w)); if (q.type === "acik_uclu") for (let i = 0; i < 5; i++) p.push(rule(Z * 2, w));
    if (q.type === "eslestirme") { const o = matchOrder(q), m = q.extra.eslestirme!; p.push(gap(4), ...table(m.map((x, i) => [`(\u00a0\u00a0\u00a0) ${i + 1}. ${x.sol}`, `${"abcdefghij"[i]}) ${m[o[i]].sag}`]), w, false)); }
    return indent2(p, d);
  }
  const indent2 = (p: Piece[], d: number) => p.map((k, i) => (i === 0 ? k : { h: k.h, draw: (x: number, y: number) => k.draw(x + d, y) }));
  const newPage = () => { doc.addPage(); if (s.filigran) { doc.save(); const z = Math.min(90, (Math.hypot(W, H) * 0.62) / Math.max(4, s.filigran.length) / 0.55); doc.rotate(-Math.atan2(H, W) * 57.2958, { origin: [W / 2, H / 2] }); doc.font(fn(true, "NotoSans")).fontSize(z).fillColor("#000").fillOpacity(0.06); doc.text(s.filigran, W / 2 - doc.widthOfString(s.filigran) / 2, H / 2 - z * 0.6, { lineBreak: false }); doc.restore(); doc.fillOpacity(1); } };
  function header(y: number): number {
    const kutu = s.baslikStil === "kutu", y0 = y, ic = kutu ? 8 : 0, L = M + ic + (e.logo ? 54 : 0), R = W - M - ic - (e.booklet ? 46 : 0), side = Math.max(L - M, W - M - R); if (kutu) y += 7; const ust = y;
    if (e.logo) try { doc.image(e.logo, M + ic, y, { fit: [48, 44] }); } catch { /* okunamayan logo sınavı engellemez */ }
    if (e.booklet) { doc.lineWidth(1).strokeColor("#000").roundedRect(R + 8, y, 38, 38, 4).stroke(); paint(inline(e.booklet, 38, { z: 20, bold: true, align: "center" }), R + 8, y + 1); paint(inline("KİTAPÇIK", 38, { z: 5.5, align: "center" }), R + 8, y + 28); }
    for (const k of satirlar(s)) {
      const t = satirMetni(k, s, e).trim(); if (!t) continue; const orta = k.hiza === "orta", x = orta ? M + side : L;
      const p = inline(t.replaceAll("$", "\\$"), orta ? W - 2 * (M + side) : R - L, { z: k.boy, bold: k.kalin, align: orta ? "center" : k.hiza === "sag" ? "right" : "left", color: k.tur === "bilgi" ? "#333" : "#000" }); paint(p, x, y); y += sum(p);
    }
    y = Math.max(y, ust + (e.booklet || e.logo ? 44 : 0)) + 6; if (kutu) { doc.lineWidth(0.9).strokeColor("#000").roundedRect(M, y0, W - 2 * M, y - y0, 5).stroke(); y += 6; }
    const f = alanlar(s).filter((k) => k.ad.trim()).map((k) => [k.ad.trim().replaceAll("$", "\\$"), k.en] as const);
    if (e.mode === "sinav" && f.length) { const tot = f.reduce((n, i) => n + i[1], 0), h = 22; let fx = M; for (const [t, k] of f) { const w = ((W - 2 * M) * k) / tot; doc.lineWidth(0.7).strokeColor("#333").rect(fx, y, w, h).stroke(); paint(inline(t + ":", w - 6, { z: 7.5, color: "#333" }).slice(0, 1), fx + 4, y + 6); fx += w; } y += h + 8; }
    if (e.mode === "sinav" && s.aciklama) { const p = inline(s.aciklama, W - 2 * M - 12, { z: Z * 0.9 }); doc.lineWidth(0.5).strokeColor("#999").roundedRect(M, y, W - 2 * M, sum(p) + 8, 4).stroke(); paint(p, M + 6, y + 4); y += sum(p) + 16; }
    if (s.baslikStil !== "cizgi") return y + 4; doc.moveTo(M, y).lineTo(W - M, y).lineWidth(0.8).strokeColor("#000").stroke(); return y + 10;
  }
  newPage(); let top = header(top0), y = top, col = 0; const starts = [top]; const used: number[] = [1];
  const next = () => { if (++col >= cols) { col = 0; newPage(); top = top0; starts.push(top); used.push(1); } else used[used.length - 1] = col + 1; y = top; }, X = () => M + col * (colW + G);
  if (e.mode === "sinav") {
    let sharedPath = "";
    e.items.forEach((it, i) => {
      const sh = it.q.images.find((k) => k.kind === "ortak"), first = sh && sh.path !== sharedPath; sharedPath = sh?.path ?? "";
      const build = (max: number) => [...(first ? [image(sh.path, sh.width, sh.height, colW, max * 0.55), gap(8)] : []), ...question(it, i + 1, first ? max * 0.42 : max)];
      let p = build(fullH), h = sum(p); const lead = y > top ? s.aralik : 0;
      if (y + lead + h > bottom) {
        if (y > top) next(); if (h > bottom - top && top !== top0 && h <= fullH) { while (top !== top0) next(); }
        if (h > bottom - top) { p = build(bottom - top); h = sum(p); }
        if (h > bottom - top) { for (const k of p) { if (y + k.h > bottom && y > top) next(); k.draw(X(), y); y += k.h; } return; } // Tek sütuna sığmayan soru: yalnızca bu durumda bölünür.
      } else y += lead;
      paint(p, X(), y); y += h;
    });
    const son = [...(s.kapanis.trim() ? inline(s.kapanis.trim().replaceAll("$", "\\$"), colW, { align: "right" }) : []), ...(s.imza && s.ogretmen.trim() ? inline(s.ogretmen.trim().replaceAll("$", "\\$"), colW, { align: "right", bold: true }) : [])];
    if (son.length) { const h = sum(son); if (y + 14 + h > bottom) next(); else y += 14; paint(son, X(), y); y += h; }
  } else {
    const W1 = W - 2 * M; paint(inline("Cevap Anahtarı", W1, { z: Z * 1.2, bold: true }), M, y); y += Z * 2.2;
    const short = e.items.every((i) => keyText(i).length <= 6), put = (p: Piece[], x = M) => { for (const k of p) { if (y + k.h > bottom) { newPage(); starts.push(top0); used.push(1); y = top0; } k.draw(x, y); y += k.h; } };
    if (short) { const n = Math.floor(W1 / 62), rows = Math.ceil(e.items.length / n); for (let r = 0; r < rows; r++) { const h = 20, it = e.items.slice(r * n, r * n + n); put([{ h, draw: (x, yy) => it.forEach((k, c) => { const cx = x + c * 62; doc.lineWidth(0.5).strokeColor("#666").rect(cx, yy, 62, h).stroke(); paint(inline(`${r * n + c + 1}.`, 26, { z: 9, color: "#555" }), cx + 5, yy + 3); paint(inline(keyText(k), 34, { z: keyText(k).length > 2 ? 7.5 : 10, bold: true }), cx + 26, yy + 3); }) }]); } }
    else e.items.forEach((k, i) => put(inline(`**${i + 1}.** ${keyText(k)}`, W1)));
    const ex = e.items.map((k, i) => ({ k, i })).filter((r) => r.k.q.explanation); if (ex.length) { y += 14; put(inline("Çözümler", W1, { z: Z * 1.1, bold: true })); for (const r of ex) { y += 5; put(inline(`**${r.i + 1}.** ${r.k.q.explanation}`, W1)); } }
  }
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(i); const t = (v: string, x: number, yy: number, w: number, al: "left" | "center" | "right", z = 7.5) => { doc.font(fn(false, "NotoSans")).fontSize(z).fillColor("#444"); const tw = doc.widthOfString(v); doc.text(v, al === "left" ? x : al === "center" ? x + (w - tw) / 2 : x + w - tw, yy, { lineBreak: false }); };
    if (s.ustBilgi) t(s.ustBilgi, M, M - 4, W - 2 * M, "left"); if (e.booklet && i) t(`${e.booklet} KİTAPÇIĞI`, M, M - 4, W - 2 * M, "right");
    if (s.altBilgi) t(s.altBilgi, M, H - M - 4, W - 2 * M, "left"); if (s.sayfaNo) t(`${i + 1} / ${range.count}`, M, H - M - 4, W - 2 * M, "center"); if (brand) t("Testodak ile hazırlandı", M, H - M - 4, W - 2 * M, "right", 6.5);
    if (e.mode === "sinav" && s.sutunCizgisi) for (let c = 1; c < cols; c++) if (i < range.count - 1 || used[i] > c) { const x = M + c * (colW + G) - G / 2; doc.moveTo(x, starts[i]).lineTo(x, bottom).lineWidth(0.5).strokeColor("#aaa").stroke(); }
  }
  doc.end(); return end;
}
