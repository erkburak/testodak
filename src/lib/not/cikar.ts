import { CELL, erase, removeTemplateInk, tightBox } from "../pdf/ink";
import { buildLines } from "../pdf/segment";
import type { Box, InkGrid, Word } from "../pdf/types";
import { yeniId, type Blok, type KutuTur } from "./model";
/** Sayfanın metin ve mürekkep verisini ders notu bölümlerine ayırır. Dosya okuma, OCR ve PDF üretimi bu dosyanın işi değildir. */
export interface Kelime extends Word { kalin?: boolean; /** OCR güveni, 0–100 */ guven?: number; /** Metin zaten biçimli ($…$) */ ham?: boolean }
export interface SayfaGirdi { no: number; width: number; height: number; words: Kelime[]; ink: InkGrid; ocr: boolean }
export interface Atlanan { sayfa: number; metin: string }
export interface Cikti { baslik: string; bloklar: Blok[]; atlanan: Atlanan[] }
const sag = (b: Box) => b.x + b.w, alt = (b: Box) => b.y + b.h, medyan = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0), kucuk = (s: string) => s.toLocaleLowerCase("tr");
const icinde = (w: Box, r: Box, p = 0) => { const x = w.x + w.w / 2, y = w.y + w.h / 2; return x > r.x - p && x < sag(r) + p && y > r.y - p && y < alt(r) + p; };
const birlesim = (l: Box[]): Box => { const x = Math.min(...l.map((b) => b.x)), y = Math.min(...l.map((b) => b.y)); return { x, y, w: Math.max(...l.map(sag)) - x, h: Math.max(...l.map(alt)) - y }; };
const PUA = /[\uE000-\uF8FF\uFFFD\u0000-\u0008]/, MADDE = /^[•●▪■◦○◆♦➢➤✓✔►▶*\u00b7–-]\s+/, SIRALI = /^(?:\d{1,2}|[a-zçğıöşü])[.)]\s+/;
const temiz = (s: string) => s.normalize("NFC").replace(/[\u{1D400}-\u{1D7FF}ﬀ-ﬆ]/gu, (c) => c.normalize("NFKC")).replace(/[\uF0B7\uF0A7\uF0D8\uF0FC\uF076]/g, "•").replace(/\u00ad/g, "").replace(/\u00a0/g, " ");
const kac = (s: string) => s.replace(/\\/g, "＼").replaceAll("$", "\\$").replace(/\*\*/g, "* *");
const tex = (s: string) => s.trim().replace(/[−–]/g, "-").replace(/[·∙]/g, "\\cdot ").replace(/×/g, "\\times ").replace(/\p{L}{2,}(?:\s+\p{L}+)*/gu, (m) => `\\text{${m}}`).replace(/%/g, "\\%");

/* ---------- Metin dışı içerik ---------- */
/** Mürekkebi, aralarında birkaç nokta kalana dek birleştirip öbeklere ayırır. */
function obekler(ink: InkGrid, r?: Box): { box: Box; n: number }[] {
  const K = 6, cols = Math.ceil(ink.cols / K), rows = Math.ceil(ink.rows / K), g = new Uint16Array(cols * rows), x0 = r ? Math.floor(r.x / CELL) : 0, x1 = r ? Math.ceil(sag(r) / CELL) : ink.cols, y0 = r ? Math.floor(r.y / CELL) : 0, y1 = r ? Math.ceil(alt(r) / CELL) : ink.rows;
  for (let y = Math.max(0, y0); y < Math.min(ink.rows, y1); y++) for (let x = Math.max(0, x0); x < Math.min(ink.cols, x1); x++) if (ink.data[y * ink.cols + x]) g[((y / K) | 0) * cols + ((x / K) | 0)]++;
  const seen = new Uint8Array(g.length), out: { box: Box; n: number }[] = [];
  for (let i = 0; i < g.length; i++) { if (!g[i] || seen[i]) continue; const q = [i]; seen[i] = 1; let n = 0, l = cols, rr = 0, t = rows, b = 0;
    for (let k = 0; k < q.length; k++) { const cx = q[k] % cols, cy = (q[k] / cols) | 0; n += g[q[k]]; l = Math.min(l, cx); rr = Math.max(rr, cx); t = Math.min(t, cy); b = Math.max(b, cy); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = cx + dx, Y = cy + dy; if (X < 0 || Y < 0 || X >= cols || Y >= rows) continue; const j = Y * cols + X; if (g[j] && !seen[j]) { seen[j] = 1; q.push(j); } } }
    const kaba = { x: l * K * CELL, y: t * K * CELL, w: (rr - l + 1) * K * CELL, h: (b - t + 1) * K * CELL }, dar = tightBox(ink, kaba); if (dar) out.push({ box: dar, n }); }
  return out;
}
/** Kısa yatay çizgiler: kesir ve kök çizgisi adayları. */
function cizgiler(ink: InkGrid): Box[] {
  const { cols, rows, data } = ink, out: Box[] = [];
  for (let y = 1; y < rows - 1; y++) { let a = -1; for (let x = 0; x <= cols; x++) { const on = x < cols && data[y * cols + x]; if (on && a < 0) a = x; if (!on && a >= 0) { const n = (x - a) * CELL; if (n >= 5 && n <= 110) { const b = { x: a * CELL, y: y * CELL, w: n, h: CELL }, p = out.find((o) => Math.abs(alt(o) - b.y) < 0.01 && Math.abs(o.x - b.x) < 2 && Math.abs(o.w - b.w) < 3); if (p) p.h += CELL; else out.push(b); } a = -1; } } }
  const dolu = (b: Box, dy: number) => { const y = Math.round((b.y + dy) / CELL); let n = 0; if (y < 0 || y >= rows) return 0; for (let x = Math.round(b.x / CELL); x < Math.round(sag(b) / CELL); x++) if (data[y * cols + x]) n++; return n / (b.w / CELL); };
  return out.filter((b) => b.h <= 1.6 && dolu(b, -0.6) < 0.25 && dolu(b, b.h + 0.4) < 0.25);
}
/** Çizginin ucu dikey bir çizgiye değiyorsa kesir değil, tablo ya da çerçevedir. */
function ucuDikey(ink: InkGrid, c: Box) { const boy = Math.round(5 / CELL), y = Math.round((c.y + c.h / 2) / CELL); return [c.x, sag(c)].some((q) => { const x0 = Math.round(q / CELL); for (let x = x0 - 3; x <= x0 + 3; x++) for (const d of [1, -1]) { let n = 0; for (let i = 1; i <= boy; i++) if (ink.data[(y + d * i) * ink.cols + x]) n++; if (n >= boy - 1) return true; } return false; }); }
/** Üst üste yazılmış basit kesir ve kökleri satır içi formüle çevirir; çözülemeyen çizgileri döndürür. */
function kesirler(p: SayfaGirdi): Box[] {
  const kalan: Box[] = [], basit = /^[\p{L}\d\s.,+\-−–·×:=()%²³]{1,28}$/u;
  for (const c of cizgiler(p.ink)) {
    if (ucuDikey(p.ink, c)) continue; // tablo çizgisi
    const h0 = medyan(p.words.filter((w) => Math.abs(w.box.y - c.y) < 40).map((w) => w.box.h)) || 10, yan = (w: Box) => sag(w) > c.x + 1 && w.x < sag(c) - 1, tam = (w: Box) => w.x > c.x - 3 && sag(w) < sag(c) + 3;
    const ust = p.words.filter((w) => yan(w.box) && alt(w.box) <= c.y + h0 * 0.35 && alt(w.box) > c.y - h0 * 0.75 && w.box.y < c.y - 2), as = p.words.filter((w) => yan(w.box) && w.box.y >= c.y - h0 * 0.3 && w.box.y < c.y + h0 * 0.8 && alt(w.box) > c.y + 2), kok = p.words.find((w) => /√\s*$/.test(w.text) && Math.abs(sag(w.box) - c.x) < 4 && w.box.y - 3 < c.y && alt(w.box) > c.y);
    if (kok && as.length && as.every((w) => tam(w.box))) { const t = as.sort((a, b) => a.box.x - b.box.x).map((w) => w.text).join(" "); if (basit.test(t)) { p.words = p.words.filter((w) => w !== kok && !as.includes(w)); const on = kok.text.replace(/√\s*$/, ""); p.words.push({ text: `${kac(on)}$\\sqrt{${tex(t)}}$`, ham: true, box: birlesim([kok.box, ...as.map((w) => w.box)]) }); erase(p.ink, { x: c.x - 1, y: c.y - 1, w: c.w + 2, h: c.h + 2 }); } else kalan.push(c); continue; }
    if (!ust.length || !as.length || !ust.every((w) => tam(w.box)) || !as.every((w) => tam(w.box))) continue;
    if (c.w > Math.max(birlesim(ust.map((w) => w.box)).w, birlesim(as.map((w) => w.box)).w) + h0 * 1.6) continue;
    const s = (l: Kelime[]) => [...l].sort((a, b) => a.box.x - b.box.x).map((w) => temiz(w.text).trim()).join(" "), u = s(ust), a = s(as); if (!basit.test(u) || !basit.test(a) || PUA.test(u + a) || u.length + a.length > 34) { kalan.push(c); continue; }
    p.words = p.words.filter((w) => !ust.includes(w) && !as.includes(w)); p.words.push({ text: `$\\frac{${tex(u)}}{${tex(a)}}$`, ham: true, box: { x: c.x, y: c.y - h0 * 0.55, w: c.w, h: h0 } }); erase(p.ink, birlesim([...ust, ...as].map((w) => w.box).concat(c)));
  }
  return kalan;
}
/** Bir alandaki uzun yatay ve dikey çizgilerin yerleri (pt). */
function izgara(ink: InkGrid, r: Box) {
  const { cols, data } = ink, x0 = Math.round(r.x / CELL), x1 = Math.round(sag(r) / CELL), y0 = Math.round(r.y / CELL), y1 = Math.round(alt(r) / CELL), ys: number[] = [], xs: number[] = [];
  const kosu = (n: number, at: (i: number) => number) => { let run = 0, best = 0, gap = 0; for (let i = 0; i < n; i++) { if (at(i)) { run += 1 + gap; gap = 0; if (run > best) best = run; } else if (run && gap < 2) gap++; else { run = 0; gap = 0; } } return best; };
  const topla = (l: number[], v: number) => { if (l.length && v - l[l.length - 1] <= 2.5) l[l.length - 1] = v; else l.push(v); };
  const say = (a: number, b: number, f: (i: number) => number, al: number) => { const hit: number[] = []; for (let i = a; i < b; i++) hit.push(f(i) >= al ? 1 : 0); return hit; };
  // Dolu renk zemini çizgi sayılmaz: çizgi en fazla 2 pt kalındır.
  const ince = (hit: number[], a: number, l: number[]) => { for (let i = 0; i < hit.length; i++) { if (!hit[i]) continue; let j = i; while (hit[j]) j++; if ((j - i) * CELL <= 2.6) topla(l, ((i + j) / 2 + a) * CELL); i = j; } };
  ince(say(y0, y1, (y) => kosu(x1 - x0, (i) => data[y * cols + x0 + i]), (x1 - x0) * 0.6), y0, ys); ince(say(x0, x1, (x) => kosu(y1 - y0, (i) => data[(y0 + i) * cols + x]), (y1 - y0) * 0.5), x0, xs);
  return { ys, xs };
}

/* ---------- Satırlar ---------- */
interface Satir { sayfa: number; box: Box; h: number; kalin: boolean; md: string; duz: string; parca: Box[]; huc: string[]; ocr: boolean; supheli: string[]; formul: boolean; ham: boolean }
function dizgi(ws: Kelime[], tumKalin: boolean): { md: string; duz: string } {
  const s = [...ws].sort((a, b) => a.box.x - b.box.x), asil = s.filter((w) => !w.ham), h0 = medyan(asil.flatMap((w) => Array(Math.max(1, w.text.trim().length)).fill(w.box.h))) || 10, taban = medyan(asil.filter((w) => w.box.h > h0 * 0.85).map((w) => w.box.y + w.box.h * 0.8)); let md = "", duz = "", b = false;
  s.forEach((w, i) => {
    const p = s[i - 1], ara = p ? w.box.x - sag(p.box) : 0, bosluk = p && (ara > Math.max(0.9, w.box.h * 0.12) || /\s$/.test(p.text) || /^\s/.test(w.text)); let t = w.ham ? w.text : temiz(w.text).replace(/\s+/g, " ").trim(); if (!t) return; duz += (bosluk ? " " : "") + (w.ham ? t.replace(/\$|\\frac|\\sqrt|\\text|[{}]/g, " ").trim() : t);
    const fark = taban - (w.box.y + w.box.h * 0.8), k = !!w.kalin && !tumKalin; let m = w.ham ? t : kac(t);
    if (!w.ham && w.guven === undefined && w.box.h < h0 * 0.82 && t.length <= 8 && p) { if (fark > h0 * 0.18) m = `$^{${tex(t)}}$`; else if (fark < -h0 * 0.08) m = `$_{${tex(t)}}$`; }
    if (k !== b) { if (b) md += "**" + (bosluk ? " " : ""); else md += (bosluk ? " " : "") + "**"; b = k; md += m; } else md += (bosluk && !md.endsWith(" ") ? " " : "") + m;
  });
  return { md: (b ? md + "**" : md).trim(), duz: duz.replace(/\s+/g, " ").trim() };
}
function satirYap(ws: Kelime[], no: number, ocr: boolean, catlak: Box[]): Satir {
  const s = [...ws].sort((a, b) => a.box.x - b.box.x), box = birlesim(s.map((w) => w.box)), hs = s.filter((w) => !w.ham).map((w) => w.box.h).sort((a, b) => a - b), h = (ocr ? hs[Math.floor(hs.length * 0.75)] : medyan(s.filter((w) => !w.ham).flatMap((w) => Array(Math.max(1, w.text.length)).fill(w.box.h)))) || box.h, n = s.reduce((a, w) => a + w.text.trim().length, 0), kalin = s.reduce((a, w) => a + (w.kalin ? w.text.trim().length : 0), 0) > n * 0.8;
  const g: Kelime[][] = [[s[0]]]; for (let i = 1; i < s.length; i++) (s[i].box.x - sag(s[i - 1].box) > Math.max(13, h * 1.5) ? g[g.push([]) - 1] : g[g.length - 1]).push(s[i]);
  const { md, duz } = dizgi(s, kalin), pua = temiz(s.filter((w) => !w.ham).map((w) => w.text).join("")), cat = catlak.some((c) => c.x < sag(box) && sag(c) > box.x && c.y > box.y - h * 0.5 && c.y < alt(box) + h * 0.5);
  return { sayfa: no, box, h, kalin, md, duz, parca: g.map((k) => birlesim(k.map((w) => w.box))), huc: g.map((k) => dizgi(k, kalin).md), ocr, supheli: s.filter((w) => w.guven !== undefined && w.guven < 60).map((w) => w.text), formul: PUA.test(pua) || cat, ham: s.some((w) => w.ham) };
}

/* ---------- Okuma sırası ---------- */
type Oge = { box: Box; ws?: Kelime[]; blok?: Blok[] };
/** Neredeyse hiçbir kelimenin geçmediği dikey şerit: sütun arası adayı. */
function oluk(ws: Kelime[], x0: number, x1: number): number | null {
  const W = x1 - x0; if (W < 200 || ws.length < 12) return null; const sat = (l: Kelime[]) => new Set(l.map((w) => Math.round((w.box.y + w.box.h / 2) / 9))).size; let en: { x: number; c: number; bos: number } | null = null;
  for (let x = x0 + W * 0.3; x < x0 + W * 0.7; x += 1) { const L = ws.filter((w) => sag(w.box) <= x + 0.5), R = ws.filter((w) => w.box.x >= x - 0.5), c = ws.length - L.length - R.length, n = Math.min(sat(L), sat(R)); if (n < 5 || c > n * 0.45) continue; const a = L.map((w) => sag(w.box)).sort((p, q) => q - p), b = R.map((w) => w.box.x).sort((p, q) => p - q), bos = b[Math.floor(b.length * 0.02)] - a[Math.floor(a.length * 0.02)]; if (!en || c < en.c || (c === en.c && bos > en.bos)) en = { x, c, bos }; }
  return en && en.bos > 3 ? en.x : null;
}
/** İki sütunu bulur; sayfa boyunca uzanan başlık ve şekiller sütunları böler. */
function sirala(l: Oge[], x0: number, x1: number, derin = 0): Oge[][] {
  const yazi = l.filter((o) => o.ws), W = x1 - x0, bx0 = Math.min(...yazi.map((o) => o.box.x)), bx1 = Math.max(...yazi.map((o) => sag(o.box))), ucte = (k: Oge[]) => k.map((o) => o.box.w).sort((a, b) => a - b)[Math.floor(k.length * 0.75)]; if (derin < 2 && yazi.length >= 8 && W > 200) {
    let en: { x: number; c: number; bos: number } | null = null;
    for (let x = x0 + W * 0.28; x < x0 + W * 0.72; x += 1.5) { const c = l.filter((o) => o.box.x < x - 1 && sag(o.box) > x + 1), L = yazi.filter((o) => sag(o.box) <= x + 1), R = yazi.filter((o) => o.box.x >= x - 1); if (L.length < 4 || R.length < 4 || c.length > l.length * 0.34) continue; if (ucte(L) < (x - bx0) * 0.55 || ucte(R) < (bx1 - x) * 0.55) continue; const bos = Math.min(...R.map((o) => o.box.x)) - Math.max(...L.map((o) => sag(o.box))); if (!en || c.length < en.c || (c.length === en.c && bos > en.bos)) en = { x, c: c.length, bos }; }
    if (en && en.bos > 2) { const x = en.x, out: Oge[][] = []; let a: Oge[] = [], b: Oge[] = []; const bosalt = () => { if (a.length) out.push(...sirala(a, x0, x, derin + 1)); if (b.length) out.push(...sirala(b, x, x1, derin + 1)); a = []; b = []; };
      for (const o of [...l].sort((p, q) => p.box.y - q.box.y)) { if (sag(o.box) <= x + 2) a.push(o); else if (o.box.x >= x - 2) b.push(o); else { bosalt(); const s = out[out.length - 1]; if (s && (s as Oge[] & { genis?: boolean }).genis) s.push(o); else { const y = [o] as Oge[] & { genis?: boolean }; y.genis = true; out.push(y); } } } bosalt(); return out; }
  }
  return [[...l].sort((p, q) => p.box.y - q.box.y)];
}

/* ---------- Bölümler ---------- */
const ORNEK = /^(örnek|soru|uygulama)\s*[-–]?\s*(\d{1,3})?\s*[:.)\-–]?(?=\s|$)/iu, COZUM = /^(çözüm|cevap|yanıt)\s*[:.\-–]?\s*/iu;
const KUTU: [RegExp, KutuTur][] = [[/^(tanım)\s*[:!\-–]/iu, "tanim"], [/^(dikkat|uyarı)\s*(?:[:!\-–]|edelim|$)/iu, "uyari"], [/^(önemli(?:\s+bilgi)?|not|bilgi(?:\s+notu)?|unutma(?:yalım)?|ipucu|hatırlatma)\s*(?:[:!\-–]|$)/iu, "bilgi"], [/^(özet(?:le)?|sonuç)\s*(?:[:!\-–]|$)/iu, "ozet"]];
interface Durum { taban: number; bloklar: Blok[]; on: Satir | null; kol: Box; ornek: Extract<Blok, { t: "ornek" }> | null; cozum: boolean; kutu: boolean }
const iz = (s: Satir): Blok["kaynak"] => ({ sayfa: s.sayfa, ...s.box });
const buyut = (b: Blok, s: Satir) => { if (b.kaynak && b.kaynak.sayfa === s.sayfa) Object.assign(b.kaynak, birlesim([b.kaynak, s.box])); if (s.supheli.length) supheli(b, s.supheli); };
function supheli(b: Blok, l: string[]) { const v = (b.kontrol?.match(/Emin olunamayan yazı: (.*)$/)?.[1].split(", ") ?? []).concat(l); b.kontrol = `Emin olunamayan yazı: ${[...new Set(v)].slice(0, 12).join(", ")}`.slice(0, 400); }
const birlestir = (a: string, b: string) => /\p{Ll}-$/u.test(a) && /^\p{Ll}/u.test(b) ? a.slice(0, -1) + b : a.endsWith("**") && b.startsWith("**") ? `${a.slice(0, -2)} ${b.slice(2)}` : `${a} ${b}`;
function satirEkle(d: Durum, s: Satir) {
  const { on } = d, son = d.bloklar.at(-1), ek = (b: Blok) => { if (s.supheli.length) supheli(b, s.supheli); if (s.ham && !b.kontrol) b.kontrol = "Kesir ya da kök yazıya çevrildi. Özgün sayfayla karşılaştırın."; d.bloklar.push(b); }, buyuk = s.h / d.taban, dy = on && on.sayfa === s.sayfa ? s.box.y - alt(on.box) : 99, yakin = dy < s.h * 1.05 && dy > -s.h, kisaOn = !on || sag(on.box) < sag(d.kol) - Math.max(24, d.kol.w * 0.16), baslikEsik = s.ocr ? 1.4 : 1.16;
  const harf = s.duz.replace(/[^\p{L}]/gu, ""), buyukHarf = harf.length > 3 && harf === harf.toLocaleUpperCase("tr"), madde = MADDE.test(s.duz), no = SIRALI.test(s.duz);
  const baslik = harf.length > 1 && !/^[A-Ea-e][).]\s/.test(s.duz) && s.duz.length < 130 && !madde && !/[,;]$/.test(s.duz) && (buyuk >= baslikEsik || ((s.kalin || (buyukHarf && !s.ocr)) && s.duz.length < 80 && !/[.:]$/.test(s.duz) && (!on || dy > s.h * 0.35 || !yakin || kisaOn) && s.box.w < d.kol.w * 0.92));
  const orn = s.duz.match(ORNEK), coz = COZUM.test(s.duz), kut = KUTU.find(([r]) => r.test(s.duz));
  if (orn && (orn[2] || /[:)\-–]$/.test(orn[0]) || s.duz.length < 14) && (kucuk(orn[1]) !== "soru" || orn[2])) { const ad = `${orn[1][0].toLocaleUpperCase("tr")}${kucuk(orn[1].slice(1))}${orn[2] ? ` ${orn[2]}` : ""}`, ilk = s.md.replace(/\*\*/g, "").slice(orn[0].length).replace(/^[\s:.)\-–]+/, ""); d.ornek = { id: yeniId(), t: "ornek", baslik: ad, soru: ilk, cozum: "", kaynak: iz(s) }; d.cozum = false; ek(d.ornek); d.kutu = false; return; }
  if (coz && (s.duz.length < 14 || /[:]/.test(s.duz.slice(0, 9)))) { const k = s.md.replace(/\*\*/g, "").replace(COZUM, ""); if (!d.ornek) { d.ornek = { id: yeniId(), t: "ornek", baslik: "Çözüm", soru: "", cozum: "", kaynak: iz(s) }; ek(d.ornek); } else buyut(d.ornek, s); d.ornek.cozum = [d.ornek.cozum, k].filter(Boolean).join("\n"); d.cozum = true; return; }
  if (kut) { d.ornek = null; const e = s.duz.match(kut[0])![0], b: Blok = { id: yeniId(), t: "kutu", tur: kut[1], baslik: e.replace(/[\s:!\-–]+$/, ""), metin: s.md.replace(/\*\*/g, "").slice(e.length).trim(), kaynak: iz(s) }; ek(b); d.kutu = true; return; }
  if (baslik && !(d.ornek && buyuk < baslikEsik)) {
    d.ornek = null; d.kutu = false; const seviye = buyuk >= (s.ocr ? 1.8 : 1.42) || (buyukHarf && s.kalin && buyuk > 1.05) ? 1 : 2;
    if (son?.t === "baslik" && on && yakin && dy < s.h * 0.7 && Math.abs(on.h - s.h) < s.h * 0.1 && son.metin.length + s.duz.length < 140 && !no && !kisaOn) { son.metin = birlestir(son.metin, s.md); buyut(son, s); return; }
    ek({ id: yeniId(), t: "baslik", seviye, metin: s.md.replace(/\*\*/g, ""), kaynak: iz(s) }); return;
  }
  const devam = son && on && yakin && Math.abs(on.h - s.h) < s.h * (s.ocr ? 0.4 : 0.14) && !madde && !no;
  if (d.ornek && (yakin || dy === 99 || dy < s.h * 3)) { const k = d.cozum ? "cozum" : "soru", v = d.ornek[k]; d.ornek[k] = v ? (devam && !kisaOn ? birlestir(v, s.md) : `${v}\n${s.md}`) : s.md; buyut(d.ornek, s); return; }
  d.ornek = null;
  if (d.kutu && son?.t === "kutu" && yakin) { const m = madde ? s.md.replace(MADDE, "• ") : s.md; son.metin = !son.metin ? m : devam && !kisaOn ? birlestir(son.metin, m) : `${son.metin}\n${m}`; buyut(son, s); return; }
  d.kutu = false;
  if (madde || no) { const m = s.md.replace(/^\*\*/, "").replace(madde ? MADDE : SIRALI, ""), t = (s.md.startsWith("**") ? "**" : "") + m; if (son?.t === "liste" && son.sirali === no && (dy < s.h * 3 || dy === 99)) { son.maddeler.push(t); buyut(son, s); } else ek({ id: yeniId(), t: "liste", sirali: no, maddeler: [t], kaynak: iz(s) }); return; }
  if (devam && son.t === "liste" && s.box.x > (on.box.x < s.box.x - 2 || !MADDE.test(on.duz) ? on.box.x - 3 : on.box.x + 3)) { son.maddeler[son.maddeler.length - 1] = birlestir(son.maddeler.at(-1)!, s.md); buyut(son, s); return; }
  // Sütun ya da sayfa değiştiren cümle sürer.
  if (son?.t === "paragraf" && on && !devam && dy !== 0 && (on.sayfa !== s.sayfa || s.box.y < on.box.y) && !/[.:!?…"”)]$/.test(on.duz) && /^\p{Ll}/u.test(s.duz)) { son.metin = birlestir(son.metin, s.md); buyut(son, s); return; }
  if (devam && son.t === "paragraf") { const girinti = s.box.x - on.box.x > 9 && s.box.x - d.kol.x > 9; if (!girinti && !kisaOn) { son.metin = birlestir(son.metin, s.md); buyut(son, s); return; } if (kisaOn && s.box.w < d.kol.w * 0.6 && dy < s.h * 0.8) { son.metin += `\n${s.md}`; buyut(son, s); return; } }
  ek({ id: yeniId(), t: "paragraf", metin: s.md, kaynak: iz(s) });
}
const gorselBlok = (no: number, b: Box, sayfaEn: number, metin: string, kontrol?: string): Blok => ({ id: yeniId(), t: "gorsel", path: "", w: Math.round((b.w * 220) / 72), h: Math.round((b.h * 220) / 72), en: Math.max(15, Math.min(100, Math.round((b.w / (sayfaEn * 0.84)) * 100))), hiza: "orta", aciklama: "", ...(metin ? { metin: metin.slice(0, 20000) } : {}), kaynak: { sayfa: no, ...b }, ...(kontrol ? { kontrol } : {}) });
const alanMetni = (ws: Kelime[]) => buildLines(ws).map((l) => dizgi(l.words as Kelime[], true).md).join("\n");
/** Aynı hizada yazılmış, çizgisiz tablo. */
function hizaliTablo(l: Satir[], i: number): { n: number; sat: string[][] } | null {
  const a = l[i], C = a.parca.length; if (C < 2 || C > 8 || /^[A-E][).]/.test(a.duz) || a.ocr) return null; const xs = a.parca.map((p) => [p.x, sag(p)]), sat = [a.huc]; let n = 1;
  for (; i + n < l.length; n++) { const r = l[i + n]; if (r.parca.length !== C || r.box.y - alt(l[i + n - 1].box) > r.h * 2 || r.formul || /^[A-E][).]/.test(r.duz) || !r.parca.every((p, k) => Math.min(sag(p), xs[k][1]) - Math.max(p.x, xs[k][0]) > -4 && (k + 1 >= C || sag(p) < xs[k + 1][0] + 2))) break; r.parca.forEach((p, k) => { xs[k] = [Math.min(xs[k][0], p.x), Math.max(xs[k][1], sag(p))]; }); sat.push(r.huc); }
  return n >= 3 || (n === 2 && C >= 3) ? { n, sat } : null;
}
const basamaksiz = (s: string) => kucuk(s).replace(/\d+/g, "#").replace(/\s+/g, "");
export function cikar(girdi: SayfaGirdi[]): Cikti {
  const atlanan: Atlanan[] = [], sayfalar = girdi.map((p) => ({ ...p, words: p.words.filter((w) => w.text.trim()).map((w) => ({ ...w })), ink: { ...p.ink, data: p.ink.data.slice() } }));
  // 1) Her sayfada yinelenen üst/alt bilgi ve sayfa numarası metne karışmaz, ama öğretmene bildirilir.
  const bant = (p: SayfaGirdi, b: Box) => alt(b) < p.height * 0.095 || b.y > p.height * 0.915, sayac = new Map<string, Set<number>>();
  const bantlar = sayfalar.map((p) => buildLines(p.words.filter((w) => bant(p, w.box)))); bantlar.forEach((l, i) => l.forEach((s) => { const k = basamaksiz(s.text); sayac.set(k, (sayac.get(k) ?? new Set()).add(i)); }));
  const esik = Math.max(2, sayfalar.length * 0.3); let numara = 0; const gorulen = new Set<string>();
  sayfalar.forEach((p, i) => { for (const s of bantlar[i]) { const tek = /^\W*(?:sayfa\s*)?\d{1,3}\W*$/i.test(s.text); if (!tek && (sayac.get(basamaksiz(s.text))!.size < esik || sayfalar.length < 2)) continue; if (tek) { if (sayfalar.length < 2) continue; numara++; } else if (!gorulen.has(basamaksiz(s.text))) { gorulen.add(basamaksiz(s.text)); atlanan.push({ sayfa: p.no, metin: s.text }); } p.words = p.words.filter((w) => !(s.words as Word[]).includes(w)); erase(p.ink, { x: s.box.x - 2, y: s.box.y - 2, w: s.box.w + 4, h: s.box.h * 1.3 + 3 }); } });
  if (numara) atlanan.push({ sayfa: 0, metin: "Sayfa numaraları" });
  // Gövde yazısının boyu bütün belgeden bulunur.
  const boy = new Map<number, number>(); for (const p of sayfalar) for (const w of p.words) { const k = Math.round(w.box.h * 2) / 2; boy.set(k, (boy.get(k) ?? 0) + w.text.length); } const taban = [...boy].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 10;
  // Filigran ve yinelenen zemin süsleri şekil sanılmasın.
  const solukPay = medyan(sayfalar.map((p) => { let n = 0; for (const v of p.ink.data) if (v >= 64) n++; return n / p.ink.data.length; }));
  if (sayfalar.length >= 6 && solukPay > 0.04) removeTemplateInk(sayfalar.map((p) => ({ no: p.no, width: p.width, height: p.height, words: [], ink: p.ink, source: "yok" as const })));
  const ogeler: Oge[][] = [], sekiller: { i: number; o: Oge; box: Box }[] = [], catlaklar: Box[][] = []; let kirinti = 0;
  sayfalar.forEach((p, i) => {
    const catlak = p.ocr ? [] : kesirler(p); catlaklar.push(catlak); const l: Oge[] = []; ogeler.push(l);
    const D = p.ink.data; let zayif = 0; for (let k = 0; k < D.length; k++) if (D[k] >= 64) zayif++;
    const kalan: InkGrid = { ...p.ink, data: D.slice() }; if (zayif > D.length * 0.3) for (let k = 0; k < D.length; k++) if (kalan.data[k] >= 64) kalan.data[k] = 0;
    for (const w of p.words) erase(kalan, { x: w.box.x - 1, y: w.box.y - w.box.h * 0.2, w: w.box.w + 2, h: w.box.h * 1.36 });
    for (const c of catlak) erase(kalan, { x: c.x - 14, y: c.y - 1.5, w: c.w + 16, h: c.h + 3 });
    if (!p.words.length) { const t = tightBox(p.ink, { x: 0, y: 0, w: p.width, h: p.height }); if (t && t.w > 20 && t.h > 20) l.push({ box: t, blok: [gorselBlok(p.no, t, p.width, "", "Bu sayfada okunabilen yazı bulunamadı. Sayfa görsel olarak alındı.")] }); return; }
    const isle = (b: Box, kap = 0) => {
      const ws = p.words.filter((w) => icinde(w.box, b)), ls = ws.length ? buildLines(ws) : [], uzun = ls.filter((s) => s.text.length > 22 && s.box.w > b.w * 0.42);
      if (b.h < 4 || b.w < 4) return; // ayırıcı çizgi
      const g = b.w > 60 && b.h > 18 ? izgara(p.ink, b) : { xs: [], ys: [] };
      if (g.ys.length >= 2 && g.xs.length + g.ys.length >= 5 && ws.length >= 3) {
        const X = [...g.xs], Y = [...g.ys]; if (!X.length || X[0] - b.x > 8) X.unshift(b.x); if (sag(b) - X[X.length - 1] > 8) X.push(sag(b)); if (Y[0] - b.y > 8) Y.unshift(b.y); if (alt(b) - Y[Y.length - 1] > 8) Y.push(alt(b));
        const C = X.length - 1, R = Y.length - 1, H = Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => ws.filter((w) => icinde(w.box, { x: X[c], y: Y[r], w: X[c + 1] - X[c], h: Y[r + 1] - Y[r] })))), dolu = H.flat().filter((h) => h.length).length;
        if (C >= 2 && C <= 12 && R >= 2 && R <= 120 && dolu >= C * R * 0.4) {
          const ic: InkGrid = { ...kalan, data: kalan.data.slice() }; for (const x of X) erase(ic, { x: x - 2, y: b.y - 1, w: 4, h: b.h + 2 }); for (const y of Y) erase(ic, { x: b.x - 1, y: y - 2, w: b.w + 2, h: 4 }); const sekil = obekler(ic, b).filter((o) => o.box.w > 9 && o.box.h > 9 && o.n > 60 && !(o.box.w > (X[1] - X[0]) * 0.8 && o.n > (o.box.w * o.box.h) / CELL / CELL * 0.7)), birlesik = H.flat().some((h) => h.some((w) => X.some((x) => w.box.x < x - 4 && sag(w.box) > x + 4)));
          const sat = H.map((r) => r.map((h) => alanMetni(h).replaceAll("**", ""))); p.words = p.words.filter((w) => !ws.includes(w));
          l.push({ box: b, blok: [sekil.length ? gorselBlok(p.no, b, p.width, sat.map((r) => r.join(" | ")).join("\n"), "Tablonun içinde şekil var. Tablo görsel olarak alındı.") : { id: yeniId(), t: "tablo", baslik: "", ustSatir: true, satirlar: sat, kaynak: { sayfa: p.no, ...b }, ...(birlesik || dolu < C * R * 0.75 ? { kontrol: "Tabloda birleşik ya da boş hücreler var. Özgün sayfayla karşılaştırın." } : {}) }] }); return;
        }
      }
      if (uzun.length >= 2 || (uzun.length && ls.length <= 3 && b.w > p.width * 0.3)) {
        // İçinde düz yazı olan çerçeve ya da renkli zemin: yazı bilgi kutusu olur, içindeki şekiller ayrılır.
        const ic: InkGrid = { ...kalan, data: kalan.data.slice() }; for (let k = 0; k < ic.data.length; k++) if (ic.data[k] >= 64) ic.data[k] = 0; const kenar = (r: Box) => { let n = 0, t = 0; for (let y = Math.round(r.y / CELL); y < Math.round(alt(r) / CELL); y++) for (let x = Math.round(r.x / CELL); x < Math.round(sag(r) / CELL); x++) { t++; if (p.ink.data[y * p.ink.cols + x]) n++; } return n / Math.max(1, t); };
        const cerceve = kenar({ x: b.x + b.w * 0.15, y: b.y, w: b.w * 0.7, h: 1 }) > 0.55 || kenar({ x: b.x + b.w * 0.15, y: alt(b) - 1, w: b.w * 0.7, h: 1 }) > 0.55 || kenar({ x: b.x, y: b.y + b.h * 0.2, w: 1, h: b.h * 0.6 }) > 0.55;
        for (const r of [{ x: b.x - 1, y: b.y - 1, w: b.w + 2, h: 5 }, { x: b.x - 1, y: alt(b) - 4, w: b.w + 2, h: 5 }, { x: b.x - 1, y: b.y, w: 5, h: b.h }, { x: sag(b) - 4, y: b.y, w: 5, h: b.h }]) erase(ic, r);
        const alt2 = obekler(ic, b).filter((o) => o.box.w > 14 && o.box.h > 14 && o.box.w * o.box.h < b.w * b.h * 0.8); if (kap < 2) for (const o of alt2) isle(o.box, kap + 1);
        if (cerceve && ls.length <= 45 && b.h < p.height * 0.7) { const kelime = p.words.filter((w) => icinde(w.box, b)); if (kelime.length) { p.words = p.words.filter((w) => !kelime.includes(w)); const d: Durum = { taban, bloklar: [], on: null, kol: birlesim(kelime.map((w) => w.box)), ornek: null, cozum: false, kutu: false }; akit(d, sirala(parcala(kelime, b.x, sag(b)), b.x, sag(b)).flat(), p, catlak); l.push({ box: b, blok: kutula(d.bloklar, p.no, b) }); } }
        return;
      }
      if (b.w < 11 || b.h < 11) { if (b.w * b.h > 40) kirinti++; return; }
      const etiket = p.words.filter((w) => icinde(w.box, b, 5) && !ls.some((s) => uzun.includes(s) && (s.words as Word[]).includes(w))), kutu = birlesim([b, ...etiket.map((w) => w.box)]), icerik = p.words.filter((w) => icinde(w.box, kutu, 0.5)); p.words = p.words.filter((w) => !icerik.includes(w));
      const o: Oge = { box: kutu, blok: [gorselBlok(p.no, { x: Math.max(0, kutu.x - 3), y: Math.max(0, kutu.y - 3), w: Math.min(p.width - Math.max(0, kutu.x - 3), kutu.w + 6), h: Math.min(p.height - Math.max(0, kutu.y - 3), kutu.h + 6) }, p.width, alanMetni(icerik), kutu.w > p.width * 0.75 && kutu.h > p.height * 0.6 ? "Sayfanın büyük bölümü tek şekil olarak alındı. İçindeki yazıyı kontrol edin." : undefined)] }; l.push(o); sekiller.push({ i, o, box: kutu });
    };
    let grup = obekler(kalan); const soluk = grup.filter((o) => { let g = 0, t = 0; for (let y = Math.round(o.box.y / CELL); y < alt(o.box) / CELL; y++) for (let x = Math.round(o.box.x / CELL); x < sag(o.box) / CELL; x++) { const q = kalan.data[y * kalan.cols + x]; if (q) { t++; if (q === 2) g++; } } return g < t * 0.04 && !p.words.some((w) => icinde(w.box, o.box)); }); if (soluk.length >= 8) { grup = grup.filter((o) => !soluk.includes(o)); kirinti += soluk.length; }
    for (const o of grup.sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h)) isle(o.box);
  });
  // 2) Her sayfada aynı yerde duran şekil (logo, süs) bir kez bildirilir.
  if (sayfalar.length >= 3) for (const s of sekiller) { const es = sekiller.filter((k) => Math.abs(k.box.x - s.box.x) < 3 && Math.abs(k.box.y - s.box.y) < 3 && Math.abs(k.box.w - s.box.w) < 5 && Math.abs(k.box.h - s.box.h) < 5); const kenarda = alt(s.box) < sayfalar[s.i].height * 0.16 || s.box.y > sayfalar[s.i].height * 0.86; if (new Set(es.map((k) => k.i)).size >= Math.max(3, sayfalar.length * (kenarda ? 0.4 : 0.75)) && s.o.blok?.length) { es.forEach((k) => { ogeler[k.i] = ogeler[k.i].filter((o) => o !== k.o); k.o.blok = []; }); atlanan.push({ sayfa: 0, metin: "Her sayfada yinelenen şekil ya da logo" }); } }
  if (kirinti) atlanan.push({ sayfa: 0, metin: `${kirinti} küçük süs ya da işaret` });
  // 3) Okuma sırası ve bölümler
  const d: Durum = { taban, bloklar: [], on: null, kol: { x: 0, y: 0, w: 1, h: 1 }, ornek: null, cozum: false, kutu: false };
  sayfalar.forEach((p, i) => { for (const kol of sirala([...ogeler[i].filter((o) => o.blok?.length), ...parcala(p.words, 0, p.width)], 0, p.width)) { const y = kol.filter((o) => o.ws); if (y.length) d.kol = birlesim(y.map((o) => o.box)); akit(d, kol, p, catlaklar[i]); } });
  let baslik = ""; const ilk = d.bloklar.slice(0, 6).filter((b) => b.t === "baslik" && b.kaynak?.sayfa === sayfalar[0]?.no).sort((a, b) => b.kaynak!.h / b.kaynak!.w * 0 + (b as { seviye: number }).seviye * -1 - (a as { seviye: number }).seviye * -1)[0];
  if (ilk?.t === "baslik" && ilk.metin.length <= 120) { baslik = ilk.metin.replace(/\$[^$]*\$/g, "").trim(); if (baslik) d.bloklar = d.bloklar.filter((b) => b !== ilk); }
  return { baslik, bloklar: d.bloklar.filter((b) => b.t !== "paragraf" || b.metin.trim()), atlanan };
}
/** Kelimeleri satırlara, satırları geniş boşluklardan parçalara ayırır; sütun bulma bu parçalarla yapılır. */
function parcala(ws: Kelime[], x0 = 0, x1 = 0): Oge[] {
  const o = oluk(ws, x0, x1); return buildLines(ws).flatMap((l) => { const s = l.words as Kelime[], g: Kelime[][] = [[s[0]]], bol = o !== null && !s.some((w) => w.box.x < o - 1 && sag(w.box) > o + 1); for (let i = 1; i < s.length; i++) ((bol && s[i - 1].box.x < o && s[i].box.x >= o - 1) || s[i].box.x - Math.max(...g[g.length - 1].map((w) => sag(w.box))) > Math.max(12, s[i].box.h * 1.3) ? g[g.push([]) - 1] : g[g.length - 1]).push(s[i]); return g.map((k) => ({ ws: k, box: birlesim(k.map((w) => w.box)) })); });
}
/** Bir sütunun satırlarını ve şekillerini yukarıdan aşağıya bölümlere aktarır. */
function akit(d: Durum, l: Oge[], p: SayfaGirdi, catlak: Box[]) {
  const dizi: (Satir | Blok[])[] = []; let bekle: Kelime[] = [];
  const bosalt = () => { if (bekle.length) for (const s of buildLines(bekle)) dizi.push(satirYap(s.words as Kelime[], p.no, p.ocr, catlak)); bekle = []; };
  for (const o of [...l].sort((a, b) => (a.blok && b.ws ? a.box.y + Math.min(8, a.box.h / 2) : a.box.y) - (b.blok && a.ws ? b.box.y + Math.min(8, b.box.h / 2) : b.box.y))) if (o.ws) bekle.push(...o.ws); else { bosalt(); dizi.push(o.blok!); } bosalt();
  for (let i = 0; i < dizi.length; i++) {
    const s = dizi[i]; if (Array.isArray(s)) { d.ornek = null; d.kutu = false; d.bloklar.push(...s); d.on = null; continue; }
    if (s.formul) { // Yazıya güvenle çevrilemeyen ifade özgün görüntüsüyle kalır.
      let k = i; const g = [s]; while (k + 1 < dizi.length) { const n = dizi[k + 1]; if (Array.isArray(n) || !n.formul || n.box.y - alt(g[g.length - 1].box) > n.h * 1.6) break; g.push(n); k++; } const c = catlak.filter((q) => g.some((r) => q.x < sag(r.box) + 4 && sag(q) > r.box.x - 4 && Math.abs(q.y - (r.box.y + r.box.h / 2)) < r.h * 1.8)), b = birlesim([...g.map((r) => r.box), ...c]);
      const x = Math.max(0, b.x - 5), y = Math.max(0, b.y - 4); d.bloklar.push(gorselBlok(p.no, { x, y, w: Math.min(p.width - x, b.w + 10), h: Math.min(p.height - y, b.h + 9) }, p.width, g.map((r) => r.duz.replace(new RegExp(PUA, "g"), "?")).join("\n"), "Matematiksel ifade özgün görüntüsüyle alındı. İsterseniz formül olarak yeniden yazın.")); d.ornek = null; d.kutu = false; d.on = null; i = k; continue; }
    const kalanlar: Satir[] = []; for (let k = i; k < dizi.length; k++) { const n = dizi[k]; if (Array.isArray(n)) break; kalanlar.push(n); } const t = hizaliTablo(kalanlar, 0);
    if (t) { const g = kalanlar.slice(0, t.n); d.ornek = null; d.kutu = false; d.bloklar.push({ id: yeniId(), t: "tablo", baslik: "", ustSatir: g[0].kalin, satirlar: t.sat, kaynak: { sayfa: p.no, ...birlesim(g.map((r) => r.box)) }, kontrol: "Çizgisiz tablo hizalamadan çıkarıldı. Sütunları kontrol edin." }); d.on = null; i += t.n - 1; continue; }
    satirEkle(d, s); d.on = s;
  }
}
/** Çerçeve içindeki yazıyı bilgi kutusuna toplar; tablo, şekil ve örnekler kutunun ardına konur. */
function kutula(l: Blok[], sayfa: number, b: Box): Blok[] {
  if (l.length === 1 && (l[0].t === "ornek" || l[0].t === "kutu" || l[0].t === "tablo" || l[0].t === "gorsel")) return l; if (l.some((x) => x.t === "ornek" || x.t === "tablo" || x.t === "gorsel") || l.length > 14) return l;
  const ilk = l[0], tek = l.find((x) => x.t === "kutu"), bas = ilk?.t === "baslik" ? ilk.metin : ilk?.t === "kutu" ? ilk.baslik : "", govde = (ilk?.t === "baslik" ? l.slice(1) : l).map((x) => (x.t === "liste" ? x.maddeler.map((m, i) => (x.sirali ? `${i + 1}. ${m}` : `• ${m}`)).join("\n") : x.t === "baslik" ? `**${x.metin}**` : x.t === "kutu" ? (x === ilk ? x.metin : `**${x.baslik}** ${x.metin}`) : "metin" in x ? x.metin : "")).filter(Boolean).join("\n"), kontrol = l.map((x) => x.kontrol).filter(Boolean)[0];
  if (!govde) return l; return [{ id: yeniId(), t: "kutu", tur: tek?.t === "kutu" ? tek.tur : "bilgi", baslik: bas.slice(0, 300), metin: govde, kaynak: { sayfa, ...b }, ...(kontrol ? { kontrol } : {}) }];
}
