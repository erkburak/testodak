import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import sharp from "sharp";
import svgToPdf from "svg-to-pdfkit";
import { rng, shuffle } from "../booklet";
import { CHART_H, CHART_W, chartSvg } from "../chart";
import { parseMarkup } from "../markup";
import { alanlar, resmiMetin, type ExamSettings } from "../sinav";
import { LABELS, type Question } from "../soru";
import { dizgi, type Piece } from "./dizgi";
export interface PdfItem { q: Question; points: number; optionOrder: string; answer: string }
export interface PdfExam { title: string; grade: number | null; subject: string | null; duration: number | null; settings: ExamSettings; items: PdfItem[]; booklet?: string; images: Map<string, Buffer>; logo?: Buffer | null; mode: "sinav" | "anahtar" }
const PT = 72 / 25.4;
/** Görselin üstünde ve altında kalan beyaz pay (yüksekliğe oranı). */
async function beyazPay(d: Buffer): Promise<{ ust: number; alt: number }> {
  try { const { data, info } = await sharp(d).flatten({ background: "#fff" }).greyscale().raw().toBuffer({ resolveWithObject: true }), { width: w, height: h, channels: c } = info, dolu = (y: number) => { let n = 0; for (let x = 0; x < w; x++) if (data[(y * w + x) * c] < 160 && ++n > 1) return true; return false; }; let a = 0, b = h - 1; while (a < h && !dolu(a)) a++; if (a === h) return { ust: 0, alt: 0 }; while (!dolu(b)) b--; return { ust: a / h, alt: (h - 1 - b) / h }; } catch { return { ust: 0, alt: 0 }; }
}
const MM = { A4: [595.28, 841.89], A5: [419.53, 595.28] } as const, DPI = 220;
/** Eşleştirmede sağ sütunun karışık sırası; aynı soru her baskıda aynı sırayı alır. */
export function matchOrder(q: Pick<Question, "id" | "extra">) { const n = q.extra.eslestirme?.length ?? 0; return shuffle(Array.from({ length: n }, (_, i) => i), rng([...q.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7))); }
export function keyText(i: Pick<PdfItem, "q" | "answer">) { if (i.q.type !== "eslestirme") return i.answer || "—"; const o = matchOrder(i.q); return o.map((_, k) => `${k + 1}-${"abcdefghij"[o.indexOf(k)]}`).join(", "); }

export async function renderExam(e: PdfExam): Promise<Buffer> {
  const s = e.settings, [a, b] = MM[s.kagit], [W, H] = s.yon === "dikey" ? [a, b] : [b, a], M = Math.min(s.kenar, W / 6);
  const doc = new PDFDocument({ size: [W, H], margin: 0, autoFirstPage: false, bufferPages: true, info: { Title: e.title, Author: s.ogretmen, Creator: "" } });
  const chunks: Buffer[] = [], end = new Promise<Buffer>((ok, no) => { doc.on("data", (c) => chunks.push(c)); doc.on("end", () => ok(Buffer.concat(chunks))); doc.on("error", no); });
  const dir = path.join(process.cwd(), "assets/fonts"); for (const f of new Set([s.font, "NotoSans"])) { doc.registerFont(f, path.join(dir, `${f}_400Regular.ttf`)); doc.registerFont(f + "-B", path.join(dir, `${f}_700Bold.ttf`)); }
  const Z = s.punto;
  const pay = new Map<string, { ust: number; alt: number }>(); if (e.mode === "sinav" && s.bosluk) { const l = [...e.images]; for (let i = 0; i < l.length; i += 8) await Promise.all(l.slice(i, i + 8).map(async ([k, d]) => pay.set(k, await beyazPay(d)))); }
  const { fn, math, inline, sum, gap, paint, indent, glue, ustBos, altBos } = dizgi(doc, s.font, Z);
  function table(rows: string[][], width: number, head = true): Piece[] {
    const n = rows[0].length, z = Z * 0.92, pad = 4, nat = Array.from({ length: n }, (_, c) => Math.min(width * 0.6, Math.max(...rows.map((r) => doc.font(fn(true)).fontSize(z).widthOfString(r[c] || " "))) + pad * 2 + 4)), tot = nat.reduce((x, y) => x + y, 0), cw = tot > width ? nat.map((w) => (w / tot) * width) : nat;
    return rows.map((r, i) => { const cells = r.map((c, k) => inline(c, cw[k] - pad * 2, { z, bold: head && i === 0, align: "center" })), h = Math.max(...cells.map(sum)) + pad * 2; return { h, draw: (x, y) => { let cx = x; cells.forEach((c, k) => { if (head && i === 0) doc.rect(cx, y, cw[k], h).fill("#eeeeee"); doc.lineWidth(0.6).strokeColor("#444").rect(cx, y, cw[k], h).stroke(); paint(c, cx + pad, y + (h - sum(c)) / 2); cx += cw[k]; }); } }; });
  }
  function image(p: string, wpx: number, hpx: number, width: number, maxH: number, num?: { box: { x: number; y: number; w: number; h: number }; text: string }): Piece {
    const k = Math.min(1, width / ((wpx * 72) / DPI), maxH / ((hpx * 72) / DPI)), w = ((wpx * 72) / DPI) * k, h = ((hpx * 72) / DPI) * k, d = e.images.get(p), b = pay.get(p);
    return { h, ust: h * (b?.ust ?? 0), alt: h * (b?.alt ?? 0), draw: (x, y) => { if (!d) return; doc.image(d, x, y, { width: w, height: h }); if (num) { const q = num.box, bh = q.h * h; doc.rect(x + q.x * w, y + q.y * h, q.w * w, bh).fill("#fff"); let z = bh * 0.72; const tw = doc.font(fn(true, "NotoSans")).fontSize(z).widthOfString(num.text), room = q.w * w + 1; if (tw > room) z *= room / tw; doc.fontSize(z).fillColor("#000").text(num.text, x + q.x * w, y + q.y * h + bh * 0.76, { lineBreak: false, baseline: "alphabetic" }); } } };
  }
  function options(it: PdfItem, width: number): Piece[] {
    const by = new Map(it.q.options.map((o) => [o.label as string, o.body])), order = [...(it.optionOrder || it.q.options.map((o) => o.label).join(""))].filter((l) => by.has(l)); if (!order.length) return [];
    const lw = doc.font(fn(true)).fontSize(Z).widthOfString("D) ") + 1, g = 8, fit = (c: number) => { const w = (width - g * (c - 1)) / c - lw; return order.every((l) => { const p = parseMarkup(by.get(l)!); if (p.some((t) => t.t === "br")) return false; const one = inline(by.get(l)!, 1e5); return one.length === 1 && lineW(by.get(l)!) <= w; }); };
    const lineW = (t: string) => { let n = 0; for (const k of parseMarkup(t)) n += k.t === "math" ? math(k.v, Z)?.w ?? 0 : k.t === "text" ? doc.font(fn(k.b)).fontSize(Z).widthOfString(k.v) : 0; return n; };
    const c = fit(order.length) ? order.length : order.length > 3 && fit(2) ? 2 : 1, cw = (width - g * (c - 1)) / c, out: Piece[] = [];
    for (let i = 0; i < order.length; i += c) { const cells = order.slice(i, i + c).map((l, k) => ({ l: LABELS[i + k], p: inline(by.get(l)!, cw - lw) })), h = Math.max(...cells.map((x) => sum(x.p))), lb = inline("**D)**", 99)[0], kay = (x: (typeof cells)[number]) => Math.max(0, x.p[0].h - Z * 1.36) / 2; out.push({ h: h + 1.5, ust: Math.min(...cells.map((x) => Math.min(ustBos(x.p), kay(x) + lb.ust!))), alt: 1.5 + Math.min(...cells.map((x) => Math.min(h - sum(x.p) + altBos(x.p), h - kay(x) - lb.h + lb.alt!))), draw: (x, y) => cells.forEach((x1, k) => { const cx = x + k * (cw + g); paint(inline(`**${x1.l})**`, lw + 4), cx, y + Math.max(0, x1.p[0].h - Z * 1.36) / 2); paint(x1.p, cx + lw, y); }) }); }
    return out;
  }
  const rule = (h: number, w: number): Piece => ({ h, alt: 2, draw: (x, y) => { doc.moveTo(x, y + h - 2).lineTo(x + w, y + h - 2).lineWidth(0.4).strokeColor("#999").dash(1.5, { space: 2 }).stroke().undash(); } });
  const cols = Math.min(s.sutun, W < 450 ? 2 : 3), G = cols > 1 ? 22 : 0, colW = (W - 2 * M - G * (cols - 1)) / cols, top0 = M + (s.ustBilgi || e.booklet ? 14 : 0), ad = e.mode === "sinav" && s.imza ? s.ogretmen.trim() : "", bottom = H - M - (s.sayfaNo || s.altBilgi || ad ? 14 : 0), fullH = bottom - top0;
  function question(it: PdfItem, n: number, maxH: number): Piece[] {
    const { q } = it, num = `${n}.`, orig = q.images.filter((i) => i.kind === "orijinal"), more = q.images.filter((i) => i.kind === "ek"), pts = s.puanGoster && it.points > 0 ? ` (${it.points.toLocaleString("tr-TR")} puan)` : "", d = Math.max(16, doc.font(fn(true)).fontSize(Z).widthOfString(num + " ") + 2), w = colW - d;
    const label = (h: number): Piece => ({ h: 0, ust: h + inline(`**${num}**`, 60)[0].ust!, draw: (x, y) => paint(inline(`**${num}**`, 60), x, y + h) });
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
  const indent2 = (p: Piece[], d: number) => p.map((k, i) => (i === 0 ? k : { ...k, draw: (x: number, y: number) => k.draw(x + d, y) }));
  const newPage = () => { doc.addPage(); if (s.filigran) { doc.save(); const z = Math.min(90, (Math.hypot(W, H) * 0.62) / Math.max(4, s.filigran.length) / 0.55); doc.rotate(-Math.atan2(H, W) * 57.2958, { origin: [W / 2, H / 2] }); doc.font(fn(true, "NotoSans")).fontSize(z).fillColor("#000").fillOpacity(0.06); doc.text(s.filigran, W / 2 - doc.widthOfString(s.filigran) / 2, H / 2 - z * 0.6, { lineBreak: false }); doc.restore(); doc.fillOpacity(1); } };
  const starts: number[] = [], used: number[] = [];
  function header(y: number): number {
    // Uzun başlık sayfadan taşmaz, sonraki sayfada sürer.
    const yer = (h: number) => { if (y + h <= bottom || y <= top0) return; starts.push(bottom); used.push(0); newPage(); y = top0; };
    const R = W - M - (e.booklet ? 46 : 0), side = Math.max(e.logo ? 54 : 0, W - M - R), ust = y;
    if (e.logo) try { doc.image(e.logo, M, y, { fit: [48, 44] }); } catch { /* okunamayan logo sınavı engellemez */ }
    if (e.booklet) { doc.lineWidth(1).strokeColor("#000").roundedRect(R + 8, y, 38, 38, 4).stroke(); paint(inline(e.booklet, 38, { z: 20, bold: true, align: "center" }), R + 8, y + 1); paint(inline("KİTAPÇIK", 38, { z: 5.5, align: "center" }), R + 8, y + 28); }
    for (const k of inline(resmiMetin(s, e).replaceAll("$", "\\$"), W - 2 * (M + side), { z: s.resmi?.boy ?? 11, bold: true, align: "center" })) { yer(k.h); k.draw(M + side, y); y += k.h; }
    if (!starts.length) y = Math.max(y, ust + (e.booklet || e.logo ? 44 : 0)); y += 6;
    // Kutusuz, ikişerli alanlar: ad-soyad solda, puan aynı satırın sağında, numara altında.
    const f = alanlar(s).map((k) => k.ad.trim().replace(/:$/, "").replaceAll("$", "\\$")), z = Math.min(11, s.resmi?.boy ?? 11), w = W - 2 * M; while (f.length && !f.at(-1)) f.pop();
    if (e.mode === "sinav" && f.length) { y += 4; for (let i = 0; i < f.length; i += 2) { const c = [0, 1].map((n) => (f[i + n] ? inline(f[i + n].includes(":") ? f[i + n] : f[i + n] + ":", n ? w * 0.3 : w * 0.68, { z, bold: true }) : [])), h = Math.max(z * 1.75, ...c.map((p) => sum(p) + z * 0.25)); yer(h); c.forEach((p, n) => paint(p, M + (n ? w * 0.7 : 0), y)); y += h; } y += 6; }
    if (e.mode === "sinav" && s.aciklama) { const p = inline(s.aciklama, W - 2 * M - 12, { z: Z * 0.9 }); yer(sum(p) + 8); doc.lineWidth(0.5).strokeColor("#999").roundedRect(M, y, W - 2 * M, sum(p) + 8, 4).stroke(); paint(p, M + 6, y + 4); y += sum(p) + 16; }
    return y + 4;
  }
  newPage(); let top = header(top0), y = top, col = 0; starts.push(top); used.push(1);
  // Sayfadaki sorular, sayfa bitince basılır; son sayfada sütunlara eşit dağıtılabilsin diye bekletilir.
  const sayfa: { p: Piece[]; h: number; ara: number; yer: number; col: number; y: number }[] = []; let bolundu = false;
  const bas = () => { for (const k of sayfa) paint(k.p, M + k.col * (colW + G), k.y); sayfa.length = 0; bolundu = false; };
  /** Son sayfanın sorularını, sırası bozulmadan en uzun sütun en kısa olacak biçimde böler; eşitlikte sol sütun dolu kalır. */
  const dengele = (alt: number) => {
    const n = sayfa.length, boy = (i: number, j: number) => { let t = sayfa[j - 1].yer; for (let k = i; k < j; k++) t += sayfa[k].h + (k > i ? sayfa[k].ara : 0); return t; };
    const bol = (i: number, g: number, son: boolean): { m: number; kes: number[] } => { if (g === 1) { const t = boy(i, n); return { m: t > bottom - top ? Infinity : t + (son ? alt : 0), kes: [n] }; } let en = { m: Infinity, kes: [n] }; for (let j = n - g + 1; j > i; j--) { const a = boy(i, j); if (a > bottom - top) continue; const r = bol(j, g - 1, son), m = Math.max(a, r.m); if (m < en.m - 0.01) en = { m, kes: [j, ...r.kes] }; } return en; };
    const g = Math.min(cols, n), r = bol(0, g, g === cols); if (r.m === Infinity) return; let i = 0;
    r.kes.forEach((j, c) => { y = top; for (const b = i; i < j; i++) { const k = sayfa[i]; if (i > b) y += k.ara; k.col = c; k.y = y; y += k.h; } }); col = g - 1; used[used.length - 1] = g;
  };
  const next = () => { if (++col >= cols) { bas(); col = 0; newPage(); top = top0; starts.push(top); used.push(1); } else used[used.length - 1] = col + 1; y = top; }, X = () => M + col * (colW + G);
  if (e.mode === "sinav") {
    let sharedPath = "", onceki = 0, oncekiId = ""; const mm = (id: string) => (s.bosluk ? (s.bosluklar[id] ?? s.bosluk) * PT : 0);
    e.items.forEach((it, i) => {
      const sh = it.q.images.find((k) => k.kind === "ortak"), first = sh && sh.path !== sharedPath; sharedPath = sh?.path ?? "";
      const build = (max: number) => [...(first ? [image(sh.path, sh.width, sh.height, colW, max * 0.55), gap(8)] : []), ...question(it, i + 1, first ? max * 0.42 : max)];
      let p = build(fullH), h = sum(p); const ara = s.bosluk ? Math.max(3, mm(oncekiId) - onceki - ustBos(p)) : s.aralik, lead = y <= top ? 0 : ara;
      // Yazarak yanıtlanan sorunun boşluğu öğrencinin çözüm yeridir; sütun sonunda da kısalmaz.
      const yer = s.bosluk && (it.q.type === "acik_uclu" || it.q.type === "kisa_cevap") ? mm(it.q.id) - altBos(p) : 0; oncekiId = it.q.id;
      if (y + lead + h + yer > bottom) {
        if (y > top) next(); if (h > bottom - top && top !== top0 && h <= fullH) { while (top !== top0) next(); }
        if (h > bottom - top) { p = build(bottom - top); h = sum(p); }
        if (h > bottom - top) { for (const k of p) { if (y + k.h > bottom && y > top) next(); k.draw(X(), y); y += k.h; } onceki = altBos(p); bolundu = true; return; } // Tek sütuna sığmayan soru: yalnızca bu durumda bölünür.
      } else y += lead;
      sayfa.push({ p, h, ara, yer, col, y }); y += h; onceki = altBos(p);
    });
    // Kapanış yazısı son sayfanın sağ altında, öğretmen adının üstünde durur; sorunun üstüne binecekse yeni sayfaya geçer.
    const son = s.kapanis.trim() ? inline(s.kapanis.trim().replaceAll("$", "\\$"), colW, { align: "right" }) : [];
    if (cols > 1 && !bolundu && sayfa.length > 1) dengele(son.length ? sum(son) + 8 : 0); bas();
    if (son.length) { const h = sum(son); if (col === cols - 1 && y + 8 > bottom - h) { newPage(); starts.push(top0); used.push(1); } paint(son, M + (cols - 1) * (colW + G), bottom - h); }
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
    if (s.altBilgi) t(s.altBilgi, M, H - M - 4, W - 2 * M, "left"); if (ad && i === range.count - 1) { const en = (W - 2 * M) * 0.42; let z = Z; const tw = doc.font(fn(true, "NotoSans")).fontSize(z).widthOfString(ad); if (tw > en) z *= en / tw; doc.fontSize(z).fillColor("#000"); doc.text(ad, W - M - doc.widthOfString(ad), H - M + 2.5, { lineBreak: false, baseline: "alphabetic" }); } if (s.sayfaNo) t(`${i + 1} / ${range.count}`, M, H - M - 4, W - 2 * M, "center");
    if (e.mode === "sinav" && s.sutunCizgisi) for (let c = 1; c < cols; c++) if (i < range.count - 1 || used[i] > c) { const x = M + c * (colW + G) - G / 2; doc.moveTo(x, starts[i]).lineTo(x, bottom).lineWidth(0.5).strokeColor("#aaa").stroke(); }
  }
  doc.end(); return end;
}
