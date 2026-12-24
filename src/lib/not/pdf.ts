import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import { dizgi, type Piece } from "../exam-pdf/dizgi";
import { parseMarkup } from "../markup";
import { CERCEVELER, KUTULAR, SABLONLAR, type Blok, type KutuTur, type NotDoc } from "./model";
/** Ders notu PDF motoru: gerçek metin ve vektör çizim. Önce bütün bölümler ölçülür, sonra sayfa kurallarına göre yerleştirilir. */
export interface NotPdf { title: string; subject: string | null; grade: number | null; topic: string | null; doc: NotDoc; images: Map<string, Buffer>; logo?: Buffer | null; /** Önizlemede her bölümün yeri PDF'e işaret olarak yazılır */ isaret?: boolean }
interface Cerceve { sol: number; sag: number; ust: number; alt: number; ciz: (x: number, y: number, w: number, h: number, ilk: boolean, son: boolean) => void }
interface Grup { id: string; tip: "metin" | "kutu" | "tablo" | "gorsel" | "baslik" | "sayfa"; ust: number; p: Piece[]; c?: Cerceve; bas?: Piece; kucult?: (h: number) => Piece[]; /** Bölünmeyen çerçeveli görsel: verilen yüksekliğe sığacak hâlini kurar */ sigdir?: (h: number) => Grup; ad?: string }
const W = 595.28, H = 841.89, KARE = 10;
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), hex = (a: number[]) => `#${a.map((n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0")).join("")}`;
const karis = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((n, i) => n + (y[i] - n) * t)); }, isik = (c: string) => { const [r, g, b] = rgb(c); return (r * 0.299 + g * 0.587 + b * 0.114) / 255; };
const IKON: Record<string, string[]> = {
  bilgi: ["M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5", "M9 18h6", "M10 22h4"],
  uyari: ["m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3", "M12 9v4", "M12 17h.01"],
  tanim: ["M12 7v14", "M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"],
  ozet: ["m3 17 2 2 4-4", "m3 7 2 2 4-4", "M13 6h8", "M13 12h8", "M13 18h8"],
  ornek: ["M12 20h9", "M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"],
};
const TUR: Record<KutuTur, string> = { bilgi: "#e08600", tanim: "#1c6fd1", uyari: "#d63333", ozet: "#2b8a3e" };

export async function notPdf(e: NotPdf): Promise<{ pdf: Buffer; sayfa: number }> {
  const t = e.doc.tasarim, S = t.sablon, varsayilan = SABLONLAR.find((s) => s.kod === S)!, Z = t.punto, eko = t.baski === "ekonomik", sb = t.baski === "siyah";
  const doc = new PDFDocument({ size: [W, H], margin: 0, autoFirstPage: false, bufferPages: true, lang: "tr-TR", info: { Title: e.title, Author: t.ogretmen, Creator: "" } } as PDFKit.PDFDocumentOptions);
  const chunks: Buffer[] = [], end = new Promise<Buffer>((ok, no) => { doc.on("data", (c) => chunks.push(c)); doc.on("end", () => ok(Buffer.concat(chunks))); doc.on("error", no); });
  const basFont: string = t.font === varsayilan.font && (S === "renkli" || S === "ilkokul") ? "Baloo2" : t.font, dir = path.join(process.cwd(), "assets/fonts");
  for (const f of new Set<string>([t.font, basFont, "NotoSans"])) { doc.registerFont(f, path.join(dir, `${f}_400Regular.ttf`)); doc.registerFont(`${f}-B`, path.join(dir, `${f}_700Bold.ttf`)); }
  const D = dizgi(doc, t.font, Z), B = dizgi(doc, basFont, Z), { sum, gap, paint } = D;
  /* Renk ve baskı seçeneği: bütün çizimler bu işlevlerden geçer. */
  const R = (c: string) => { if (!sb) return c; const g = isik(c) * 255; return hex([g, g, g]); }, ana = t.renk, tint = (c: string, k = 0.9) => karis(c, "#ffffff", k), koyu = (c: string, k = 0.35) => karis(c, "#000000", k), METIN = S === "ilkokul" ? "#22303c" : "#1d2530", GRI = "#66707c";
  const PALET = S === "ilkokul" ? [ana, "#e8590c", "#1c7ed6", "#c2255c", "#7048e8"] : [ana, "#1c7ed6", "#2b8a3e", "#ae3ec9", "#e08600"];
  type Sekil = () => PDFKit.PDFDocument;
  /** Dolu zemin; ekonomik baskıda yalnızca ince çerçeve kalır. */
  const zemin = (s: Sekil, c: string, cizgi: string | null = null) => { if (eko) { if (cizgi) s().lineWidth(0.8).strokeColor(cizgi).stroke(); } else s().fill(R(c)); };
  const cizgi = (s: Sekil, c: string, k = 0.8) => { s().lineWidth(k).strokeColor(R(c)).stroke(); };
  /** Koyu zemin üstündeki yazının rengi. */
  const ters = (c: string) => (eko ? koyu(c, 0.2) : isik(c) > 0.62 ? "#1d2530" : "#ffffff");
  const hat = (x1: number, y1: number, x2: number, y2: number, c: string, k = 0.8) => cizgi(() => doc.moveTo(x1, y1).lineTo(x2, y2), c, k);
  const ikon = (ad: string, x: number, y: number, b: number, c: string, k = 2) => { doc.save().translate(x, y).scale(b / 24).lineWidth(k).lineCap("round").lineJoin("round").strokeColor(R(c)); for (const d of IKON[ad]) doc.path(d).stroke(); doc.restore(); };
  const yildiz = (cx: number, cy: number, r: number) => { for (let i = 0; i < 10; i++) { const a = (Math.PI / 5) * i - Math.PI / 2, q = i % 2 ? r * 0.45 : r, x = cx + Math.cos(a) * q, y = cy + Math.sin(a) * q; if (i) doc.lineTo(x, y); else doc.moveTo(x, y); } return doc.closePath(); };
  const kareli = (x: number, y: number, w: number, h: number, c: string) => { doc.save().rect(x, y, w, h).clip(); for (let i = Math.ceil(x / KARE) * KARE; i < x + w; i += KARE) hat(i, y, i, y + h, c, 0.35); for (let i = Math.ceil(y / KARE) * KARE; i < y + h; i += KARE) hat(x, i, x + w, i, c, 0.35); doc.restore(); };
  const kesir = (s: string) => s.replaceAll("\\frac", "\\dfrac"); // satır içi kesirler okunacak boyda kalsın
  type YaziO = { z?: number; bold?: boolean; align?: "left" | "center" | "right"; color?: string };
  /** Sığmayan formülü olan metin, sayfadan taşmasın diye küçültülür. */
  const yaz = (ham: string, w: number, o: YaziO = {}, M = D): Piece[] => { const s = kesir(ham); let z = o.z ?? Z; const en = Math.max(0, ...parseMarkup(s).map((k) => (k.t === "math" ? M.math(k.v, z)?.w ?? 0 : 0))); if (en > w) z = Math.max(4, (z * w) / en); const c = R(o.color ?? METIN); return M.inline(s, w, { ...o, z, color: c }); };
  const tek = (s: string, x: number, y: number, w: number, o: YaziO = {}, M = B) => { const p = yaz(s, w, o, M); if (p[0]) p[0].draw(x, y); };
  const en = (s: string, z: number, b = true, f = basFont) => doc.font(b ? `${f}-B` : f).fontSize(z).widthOfString(s);
  const kisalt = (s: string, w: number, z: number, b = false, f: string = t.font) => { if (en(s, z, b, f) <= w) return s; let k = s; while (k.length > 1 && en(`${k}…`, z, b, f) > w) k = k.slice(0, -1); return `${k.trimEnd()}…`; };
  const ara = S === "ilkokul" ? Z * 0.42 : S === "minimal" ? Z * 0.18 : Z * 0.28; // satır arası
  const acik = (p: Piece[]): Piece[] => p.map((k) => ({ h: k.h + ara, draw: (x, y) => k.draw(x, y + ara / 2) }));
  const imler: Record<string, (x: number, y: number, i: number) => void> = {
    modern: (x, y) => zemin(() => doc.rect(x + 2, y - 2.2, 4.4, 4.4), ana, ana), renkli: (x, y, i) => zemin(() => doc.circle(x + 4, y, 3), PALET[i % PALET.length], PALET[i % PALET.length]), minimal: (x, y) => hat(x + 1, y, x + 6.5, y, "#444444", 0.9),
    premium: (x, y) => zemin(() => doc.moveTo(x + 4, y - 3.6).lineTo(x + 7.6, y).lineTo(x + 4, y + 3.6).lineTo(x + 0.4, y).closePath(), "#b08d3c", "#b08d3c"), matfen: (x, y) => zemin(() => doc.moveTo(x + 1, y - 3.4).lineTo(x + 7, y).lineTo(x + 1, y + 3.4).closePath(), ana, ana), ilkokul: (x, y, i) => zemin(() => yildiz(x + 6, y, 6), PALET[(i + 1) % PALET.length], PALET[(i + 1) % PALET.length]),
  };
  const imEn = S === "ilkokul" ? 19 : 14;
  /** Asılı girintili tek madde. */
  const madde = (s: string, w: number, no: string | null, i: number, o: YaziO = {}): Piece[] => {
    const d = no ? Math.max(imEn + 4, en(no, Z, true, t.font) + 7) : imEn, p = acik(yaz(s, w - d, o)); if (!p.length) return [];
    return p.map((k, j) => ({ h: k.h, draw: (x, y) => { if (j === 0) { if (no) tek(no, x, y + ara / 2, d + 10, { bold: true, color: S === "minimal" ? METIN : S === "premium" ? "#8a6a1f" : ana, z: o.z }, D); else imler[S](x, y + ara / 2 + Math.min(k.h, Z * 1.3) * 0.5, i); } k.draw(x + d, y); } }));
  };
  /** Kutu ve örnek metni: her satır ayrı paragraf, "•" ve "1." ile başlayanlar madde olur. */
  const govde = (s: string, w: number, o: YaziO = {}): Piece[] => { let acikB = false, n = 0; return s.split("\n").flatMap((l) => { let m = acikB ? `**${l}` : l; if ((m.match(/\*\*/g)?.length ?? 0) % 2) { m += "**"; acikB = true; } else acikB = false; if (!m.replace(/\*/g, "").trim()) return [gap(Z * 0.5)]; const b = m.match(/^\s*•\s+(.*)$/), r = m.match(/^\s*(\d{1,2}[.)])\s+(.*)$/); return b ? madde(b[1], w, null, n++, o) : r ? madde(r[2], w, r[1], n++, o) : acik(yaz(m, w, o)); }); };

  const KENAR = { modern: 54, renkli: 46, minimal: 56, premium: 58, matfen: 48, ilkokul: 48 }[S], X = KENAR, G = W - 2 * KENAR;
  const TEPE = { modern: 58, renkli: 50, minimal: 52, premium: 66, matfen: 58, ilkokul: 48 }[S], DIP = H - { modern: 56, renkli: 58, minimal: 50, premium: 68, matfen: 54, ilkokul: 76 }[S], TAM = DIP - TEPE;
  const dersSinif = [e.subject, e.grade ? `${e.grade}. sınıf` : null].filter(Boolean).join(" · "), kisi = [t.kurum, t.ogretmen].filter(Boolean).join(" · ");
  /* ---------- Başlıklar ---------- */
  let n1 = 0, n2 = 0;
  const metinNo = /^\s*(\d+(\.\d+)*[.)]?|[A-ZÇĞİÖŞÜ][.)])\s+/;
  function baslik(b: Extract<Blok, { t: "baslik" }>): Grup {
    const bir = b.seviye === 1, no = bir ? ++n1 : ++n2; if (bir) n2 = 0; const ad = b.metin.replace(/\$|\*\*/g, ""), grup = (ust: number, p: Piece[], alt: number): Grup => ({ id: b.id, tip: "baslik", ust, p: [B.glue([...p, gap(alt)])], ad }), kendi = metinNo.test(b.metin);
    if (S === "modern") { if (!bir) return grup(Z, yaz(b.metin, G, { bold: true, z: Z * 1.16, color: koyu(ana, 0.05) }, B), 3); const p = yaz(b.metin, G, { bold: true, z: Z * 1.55 }, B); return grup(Z * 1.7, [...p, { h: 8, draw: (x, y) => { doc.rect(x, y + 3, 30, 2.6).fill(R(ana)); } }], 5); }
    if (S === "renkli") { const c = PALET[(Math.max(1, n1) - 1) % PALET.length]; if (!bir) { const p = yaz(b.metin, G - 18, { bold: true, z: Z * 1.25, color: koyu(c, 0.12) }, B), h = sum(p); return grup(Z * 0.9, [{ h, draw: (x, y) => { zemin(() => doc.roundedRect(x, y + 3, 6, h - 6, 3), c, c); paint(p, x + 15, y); } }], 2); }
      const p = yaz(b.metin, G - 40, { bold: true, z: Z * 1.5, color: ters(c) }, B), h = sum(p) + 12, w = Math.min(G, (p.length > 1 ? G - 40 : en(ad, Z * 1.5)) + 40); return grup(Z * 1.6, [{ h, draw: (x, y) => { zemin(() => doc.roundedRect(x, y, w, h, Math.min(h / 2, 17)), c, c); paint(p, x + 20, y + 6); if (w < G - 60) for (const [i, q] of [12, 24, 35].entries()) zemin(() => doc.circle(x + w + q, y + h / 2, 3.4 - i * 0.8), PALET[(n1 + i) % PALET.length], c); } }], 7); }
    if (S === "minimal") { const p = yaz(b.metin, G, { bold: true, z: Z * (bir ? 1.3 : 1.05), color: "#111111" }, B); return grup(Z * (bir ? 1.5 : 0.9), bir ? [...p, { h: 4, draw: (x, y) => hat(x, y + 2, x + G, y + 2, "#999999", 0.5) }] : p, bir ? 4 : 2); }
    if (S === "premium") { if (!bir) { const p = yaz(b.metin, G - 16, { bold: true, z: Z * 1.16, color: ana }, B); return grup(Z * 0.9, [{ h: sum(p) + 3, draw: (x, y) => { paint(p, x, y); hat(x, y + sum(p) + 1, x + 42, y + sum(p) + 1, "#b08d3c", 1.1); } }], 4); }
      const p = yaz(b.metin, G - 48, { bold: true, z: Z * 1.5, color: ana }, B), h = Math.max(30, sum(p) + 8); return grup(Z * 1.8, [{ h, draw: (x, y) => { zemin(() => doc.rect(x, y, 34, h), ana, ana); if (kendi) zemin(() => doc.moveTo(x + 17, y + h / 2 - 7).lineTo(x + 24, y + h / 2).lineTo(x + 17, y + h / 2 + 7).lineTo(x + 10, y + h / 2).closePath(), "#d9b65c", "#b08d3c"); else tek(String(no), x, y + h / 2 - Z * 0.95, 34, { bold: true, z: Z * 1.5, align: "center", color: eko ? ana : "#f0d48a" }); hat(x + 34, y + h - 0.6, x + G, y + h - 0.6, "#b08d3c", 1.2); paint(p, x + 46, y + (h - sum(p)) / 2 - 1); } }], 8); }
    if (S === "matfen") { const et = kendi ? "" : bir ? `${no}` : `${Math.max(1, n1)}.${no}`, z = Z * (bir ? 1.45 : 1.12), d = et ? en(et, z) + (bir ? 20 : 8) : bir ? 14 : 0, p = yaz(b.metin, G - d - 6, { bold: true, z, color: bir ? koyu(ana, 0.45) : ana }, B), h = sum(p) + (bir ? 8 : 0); return grup(Z * (bir ? 1.6 : 0.9), [{ h, draw: (x, y) => { if (bir) { zemin(() => doc.rect(x, y, G, h), tint(ana, 0.88)); zemin(() => doc.rect(x, y, d - 6, h), ana, ana); if (eko) hat(x, y + h, x + G, y + h, ana, 1); if (et) tek(et, x, y + 4, d - 6, { bold: true, z, align: "center", color: ters(ana) }); paint(p, x + d + 4, y + 4); } else { if (et) tek(et, x, y, d + 6, { bold: true, z, color: GRI }); paint(p, x + d, y); } } }], bir ? 7 : 3); }
    const c = PALET[(Math.max(1, n1) - 1) % PALET.length]; if (!bir) { const p = yaz(b.metin, G - 26, { bold: true, z: Z * 1.2, color: koyu(c, 0.1) }, B); return grup(Z * 0.8, [{ h: sum(p), draw: (x, y) => { zemin(() => yildiz(x + 9, y + p[0].h / 2, 9), "#fcc419", "#e08600"); paint(p, x + 24, y); } }], 3); }
    const p = yaz(b.metin, G - 10, { bold: true, z: Z * 1.6, color: c }, B), w = Math.min(G, p.length > 1 ? G : en(ad, Z * 1.6)); return grup(Z * 1.3, [...p, { h: 9, draw: (x, y) => { doc.lineCap("round").moveTo(x + 2, y + 3); for (let i = 0; i < w / 14; i++) doc.quadraticCurveTo(x + 9 + i * 14, y + (i % 2 ? -1 : 8), x + 16 + i * 14, y + 3); doc.lineWidth(2.6).strokeColor(R("#fcc419")).stroke().lineCap("butt"); } }], 6);
  }
  /* ---------- Kutular ---------- */
  function kutu(b: Extract<Blok, { t: "kutu" }>, resim?: (w: number) => Piece[]): Grup {
    const c = S === "modern" || S === "premium" || S === "matfen" ? (b.tur === "uyari" ? (S === "premium" ? "#a33b2a" : "#c2410c") : b.tur === "ozet" && S !== "premium" ? "#3d6b4f" : ana) : TUR[b.tur], bas = b.baslik.trim(), g = (c1: Cerceve, p: Piece[], ust = Z * 0.95): Grup => ({ id: b.id, tip: "kutu", ust, p, c: c1 });
    const ic = (sol: number, sag: number, b1: Piece[] = [], o: YaziO = {}) => [...b1, ...(resim ? resim(G - sol - sag) : govde(b.metin, G - sol - sag, o))];
    if (S === "modern") return g({ sol: 38, sag: 14, ust: 9, alt: 9, ciz: (x, y, w, h, ilk) => { zemin(() => doc.rect(x, y, w, h), tint(c, 0.92)); doc.rect(x, y, 3.2, h).fill(R(c)); if (ilk) ikon(b.tur, x + 14, y + 10, 15, c); } }, ic(38, 14, bas ? acik(yaz(bas, G - 52, { bold: true, color: c }, B)) : []));
    if (S === "renkli") return g({ sol: 46, sag: 16, ust: 12, alt: 12, ciz: (x, y, w, h, ilk) => { zemin(() => doc.roundedRect(x, y, w, h, 12), tint(c, 0.86), c); if (ilk) { zemin(() => doc.circle(x + 24, y + 22, 13), c, c); ikon(b.tur, x + 16.5, y + 14.5, 15, ters(c), 2.3); } } }, ic(46, 16, bas ? [...yaz(bas, G - 62, { bold: true, z: Z * 1.15, color: koyu(c, 0.15) }, B), gap(2)] : []));
    if (S === "minimal") return g({ sol: 12, sag: 0, ust: 2, alt: 2, ciz: (x, y, _w, h) => hat(x + 1, y, x + 1, y + h, "#222222", b.tur === "uyari" ? 2.4 : 1.1) }, ic(12, 0, bas ? acik(yaz(bas, G - 12, { bold: true, color: "#111111" }, B)) : []), Z * 0.8);
    if (S === "premium") { const z = Z * 0.92, bw = bas ? Math.min(G - 60, en(bas, z) + 24) : 0; return g({ sol: 18, sag: 18, ust: bas ? 19 : 12, alt: 12, ciz: (x, y, w, h, ilk) => { const u = bas && ilk ? 8 : 0; zemin(() => doc.rect(x, y + u, w, h - u), "#fbf8f0"); cizgi(() => doc.rect(x, y + u, w, h - u), c, 0.9); cizgi(() => doc.rect(x + 2.6, y + u + 2.6, w - 5.2, h - u - 5.2), "#c9ab62", 0.4); if (u) { doc.rect(x + 16, y, bw, 17).fill(eko ? "#ffffff" : R(c)); if (eko) cizgi(() => doc.rect(x + 16, y, bw, 17), c); tek(kisalt(bas, G - 84, z, true, basFont), x + 16, y + 8.5 - z * 0.62, bw, { bold: true, z, align: "center", color: eko ? c : "#ffffff" }); } } }, ic(18, 18)); }
    if (S === "matfen") return g({ sol: 14, sag: 14, ust: 8, alt: 9, ciz: (x, y, w, h, ilk) => { zemin(() => doc.roundedRect(x, y, w, h, 3), tint(c, 0.95)); cizgi(() => doc.roundedRect(x, y, w, h, 3), c, 0.9); if (ilk) ikon(b.tur, x + w - 24, y + 7, 14, c); } }, ic(14, 14, bas ? acik(yaz(bas, G - 60, { bold: true, color: koyu(c, 0.1) }, B)) : []));
    return g({ sol: 62, sag: 18, ust: 14, alt: 14, ciz: (x, y, w, h, ilk) => { zemin(() => doc.roundedRect(x + 1.5, y + 1.5, w - 3, h - 3, 17), tint(c, 0.88)); cizgi(() => doc.roundedRect(x + 1.5, y + 1.5, w - 3, h - 3, 17), c, 2.6); if (ilk) { zemin(() => yildiz(x + 33, y + 34, 23), "#ffd43b", "#e08600"); ikon(b.tur, x + 24, y + 25, 18, koyu(c, 0.2), 2.6); } } }, [...ic(62, 18, bas ? [...yaz(bas, G - 80, { bold: true, z: Z * 1.2, color: koyu(c, 0.1) }, B), gap(2)] : []), ...(!resim && b.metin.length < 40 ? [gap(14)] : [])]);
  }
  /* ---------- Örnek ve çözüm ---------- */
  function ornek(b: Extract<Blok, { t: "ornek" }>, resim?: (w: number) => Piece[]): Grup {
    const soru = (w: number) => (resim ? resim(w) : govde(b.soru, w));
    const bas = b.baslik.trim() || "Örnek", koz = b.cozum.trim(), g = (c1: Cerceve, p: Piece[]): Grup => ({ id: b.id, tip: "kutu", ust: Z, p, c: c1 });
    /** Çözüm zemini parça parça boyanır; kutu sayfaya bölünse de kaymaz. */
    const alan = (p: Piece[], sol: number, sag: number, f: (x: number, y: number, w: number, h: number) => void): Piece[] => p.map((k) => ({ h: k.h, draw: (x, y) => { f(x - sol, y, G, k.h + 0.4); k.draw(x, y); } }));
    const et = (s: string, w: number, c: string, z = Z) => acik(yaz(s, w, { bold: true, color: c, z }, B));
    if (S === "modern") { const w = G - 32; return g({ sol: 16, sag: 16, ust: 0, alt: 10, ciz: (x, y, ww, h) => cizgi(() => doc.rect(x, y, ww, h), tint(ana, 0.55), 0.8) }, [...alan([gap(5), ...yaz(bas, w, { bold: true, color: ana }, B), gap(5)], 16, 16, (x, y, ww, h) => zemin(() => doc.rect(x, y, ww, h), tint(ana, 0.92))), gap(6), ...soru(w), ...(koz ? [gap(6), { h: 1, draw: (x: number, y: number) => hat(x, y, x + w, y, tint(ana, 0.6), 0.6) }, gap(5), ...et("Çözüm", w, ana), ...govde(b.cozum, w)] : [])]); }
    if (S === "renkli") { const c = "#7048e8", w = G - 36, k = koz ? alan([gap(8), ...et("Çözüm", w, "#2b8a3e", Z * 1.1), ...govde(b.cozum, w), gap(4)], 18, 18, (x, y, ww, h) => zemin(() => doc.rect(x + 1.5, y, ww - 3, h), "#ebfbee")) : [], bw = Math.min(G - 40, en(bas, Z * 1.1) + 44); return g({ sol: 18, sag: 18, ust: 30, alt: 9, ciz: (x, y, ww, h, ilk) => { const u = ilk ? 10 : 0; doc.lineWidth(1.5).strokeColor(R(c)).dash(5, { space: 3 }).roundedRect(x + 0.8, y + u, ww - 1.6, h - u, 10).stroke().undash(); if (ilk) { doc.roundedRect(x + 16, y, bw, 23, 11).fill(eko ? "#ffffff" : R(c)); if (eko) cizgi(() => doc.roundedRect(x + 16, y, bw, 23, 11), c); ikon("ornek", x + 26, y + 5, 13, ters(c), 2.3); tek(kisalt(bas, G - 90, Z * 1.1, true, basFont), x + 45, y + 11.5 - Z * 0.72, bw, { bold: true, z: Z * 1.1, color: ters(c) }); } } }, [...soru(w), ...(koz ? [gap(7), ...k] : [])]); }
    if (S === "minimal") return g({ sol: 0, sag: 0, ust: 0, alt: 0, ciz() {} }, resim ? [...acik(yaz(`**${bas}**`, G)), ...resim(G)] : [...acik(yaz(b.soru ? `**${bas}.** ${b.soru.split("\n")[0]}` : `**${bas}**`, G)), ...govde(b.soru.split("\n").slice(1).join("\n"), G).filter(() => b.soru.includes("\n")), ...(koz ? [gap(2), ...govde(`**Çözüm.** ${b.cozum}`, G - 14).map((k) => ({ h: k.h, draw: (x: number, y: number) => k.draw(x + 14, y) }))] : [])]);
    if (S === "premium") { const w = G - 74; return g({ sol: 60, sag: 14, ust: 10, alt: 10, ciz: (x, y, ww, h, ilk) => { zemin(() => doc.rect(x, y, 44, h), "#eef1f5"); cizgi(() => doc.rect(x, y, ww, h), ana, 0.7); hat(x + 44, y, x + 44, y + h, "#b08d3c", 1.4); if (ilk) ikon("ornek", x + 13, y + 11, 18, ana, 1.7); } }, [...et(bas, w, ana, Z * 1.08), ...soru(w), ...(koz ? [gap(7), ...et("Çözüm", w, "#8a6a1f"), ...govde(b.cozum, w)] : [])]); }
    if (S === "matfen") { const w = G - 32, k = koz ? alan([gap(6), ...et("Çözüm", w, koyu(ana, 0.1)), ...govde(b.cozum, w), gap(9)], 16, 16, (x, y, ww, h) => { if (!eko) kareli(x + 0.6, y, ww - 1.2, h, tint(ana, 0.75)); }) : []; return g({ sol: 16, sag: 16, ust: 0, alt: koz ? 0 : 9, ciz: (x, y, ww, h) => cizgi(() => doc.rect(x, y, ww, h), ana, 1.1) }, [...alan([gap(4), ...yaz(bas, w, { bold: true, color: ters(ana) }, B), gap(4)], 16, 16, (x, y, ww, h) => { zemin(() => doc.rect(x, y, ww, h), ana); }), gap(6), ...soru(w), gap(6), ...(koz ? [{ h: 0.9, draw: (x: number, y: number) => hat(x - 16, y, x + w + 16, y, ana, 0.9) }, ...k] : [])]); }
    const c = "#1c7ed6", w = G - 40, k = koz ? alan([gap(8), ...et("Çözelim", w, "#2b8a3e", Z * 1.15), ...govde(b.cozum, w), gap(3)], 20, 20, (x, y, ww, h) => zemin(() => doc.rect(x + 2.6, y, ww - 5.2, h), "#e6fcf5")) : []; return g({ sol: 20, sag: 20, ust: 13, alt: 13, ciz: (x, y, ww, h, ilk) => { cizgi(() => doc.roundedRect(x + 1.5, y + 1.5, ww - 3, h - 3, 17), c, 2.6); if (ilk) ikon("ornek", x + ww - 42, y + 12, 24, "#e8590c", 2.2); } }, [...et(bas, w - 30, c, Z * 1.2), ...soru(w), ...(koz ? [gap(8), ...k] : [])]);
  }
  /* ---------- Tablo ---------- */
  function tablo(b: Extract<Blok, { t: "tablo" }>): Grup {
    const n = Math.max(...b.satirlar.map((r) => r.length)), rows = b.satirlar.map((r) => [...r, ...Array<string>(n - r.length).fill("")]), pad = S === "ilkokul" ? 8 : 6, z = Z * (n > 6 ? 0.8 : n > 4 ? 0.88 : 0.95);
    const olc = (s: string, bold: boolean) => { let m = 0, k = 0; for (const l of kesir(s).split("\n")) { let a = 0; for (const p of parseMarkup(l)) { const w = p.t === "math" ? D.math(p.v, z)?.w ?? 0 : p.t === "text" ? en(p.v, z, bold || p.b, t.font) : 0; a += w; k = Math.max(k, p.t === "text" ? Math.max(0, ...p.v.split(/\s+/).map((q) => en(q, z, bold || p.b, t.font))) : w); } m = Math.max(m, a); } return [m, k]; };
    const nat = Array(n).fill(0) as number[], dar = Array(n).fill(0) as number[]; rows.forEach((r, i) => r.forEach((s, j) => { const [a, k] = olc(s, b.ustSatir && i === 0); nat[j] = Math.max(nat[j], a + pad * 2 + 2); dar[j] = Math.max(dar[j], k + pad * 2 + 2); }));
    const T = nat.reduce((a, q) => a + q, 0), A = dar.reduce((a, q) => a + q, 0), cw = T <= G ? nat.map((q) => q + (G - T) / n) : A >= G ? dar.map((q) => (q / A) * G) : dar.map((q, i) => q + ((nat[i] - q) / Math.max(1, T - A)) * (G - A));
    const rk = S === "minimal" ? "#222222" : ana, dikeyC = S === "matfen" || S === "ilkokul" || S === "premium", kalin = S === "ilkokul" ? 1.6 : 0.6;
    const kisaHepsi = rows.every((r) => r.every((c) => c.length < 14)), sayisal = Array.from({ length: n }, (_, j) => kisaHepsi || rows.slice(b.ustSatir ? 1 : 0).every((r) => /^[\d\s.,%+\-–/:]*$/.test(r[j])));
    const satirP = (r: string[], i: number): Piece[] => { const ust = b.ustSatir && i === 0, dolu = ust && !(S === "modern" || S === "minimal"), al = (j: number): "left" | "center" => (sayisal[j] && !(j === 0 && S === "modern") ? "center" : "left"), hucre = r.map((s, j) => s.split("\n").flatMap((q) => yaz(q, cw[j] - pad * 2, { z, bold: ust, align: al(j), color: ust ? (S === "modern" ? ana : S === "minimal" ? "#111111" : ters(rk)) : METIN })));
      // Sayfadan uzun hücre parçalara ayrılır.
      const par: Piece[][][] = [[...hucre.map(() => [] as Piece[])]], sinir = TAM * 0.55; hucre.forEach((h, j) => { let k = 0, u = 0; for (const p of h) { if (u + p.h > sinir) { k++; u = 0; if (!par[k]) par[k] = hucre.map(() => []); } par[k][j].push(p); u += p.h; } });
      return par.map((h) => { const y0 = Math.max(z * 1.2, ...h.map(sum)) + pad * 1.5; return { h: y0, draw: (x, y) => { if (dolu) zemin(() => doc.rect(x, y, G, y0), rk, rk); else if (!ust && i % 2 === (b.ustSatir ? 0 : 1) && (S === "renkli" || S === "ilkokul" || S === "matfen")) zemin(() => doc.rect(x, y, G, y0), tint(rk, 0.93)); let cx = x; h.forEach((p, j) => { if (dikeyC) cizgi(() => doc.rect(cx, y, cw[j], y0), S === "premium" ? "#a9b4c2" : tint(rk, 0.35), kalin); paint(p, cx + pad, y + (y0 - sum(p)) / 2); cx += cw[j]; }); if (!dikeyC) hat(x, y + y0, x + G, y + y0, ust ? rk : tint(rk, 0.7), ust ? 1.4 : 0.6); if (ust && !dolu) hat(x, y, x + G, y, rk, 1.4); } }; }); };
    const p = rows.flatMap((r, i) => satirP(r, i)), bas = b.ustSatir && rows.length > 1 && p[0].h < TAM * 0.3 ? p.shift() : undefined, adi = b.baslik.trim() ? D.glue([...yaz(b.baslik, G, { bold: true, z: Z * 0.95, color: S === "minimal" ? "#111111" : koyu(rk, 0.1) }, B), gap(4)]) : null;
    if (adi) { if (bas) return { id: b.id, tip: "tablo", ust: Z * 0.9, p: [{ h: 0, draw() {} }, ...p], bas: D.glue([adi, bas]) }; p.unshift(adi); } return { id: b.id, tip: "tablo", ust: Z * 0.9, p, bas };
  }
  type Gorsel = Extract<Blok, { t: "gorsel" }>;
  const acikResim = new Map<string, Buffer>(), resimAl = (p: string) => { let r = acikResim.get(p); if (!r) { const d = e.images.get(p); if (!d) return null; r = (doc as unknown as { openImage: (b: Buffer) => Buffer }).openImage(d); acikResim.set(p, r); } return r; };
  const carpan = doc.ref({ Type: "ExtGState", BM: "Multiply" }); carpan.end({} as never);
  const altYazi = (b: Gorsel, w: number) => (b.aciklama.trim() ? [gap(4), ...yaz(b.aciklama, w, { z: Z * 0.86, align: "center", color: GRI })] : []), cozumBos = (b: Gorsel) => (b.bosluk ? [gap((b.bosluk * 72) / 25.4)] : []), kayma = (b: Gorsel, w: number, tam: number, pay = 0) => (b.hiza === "sol" ? pay : b.hiza === "sag" ? tam - w - pay : (tam - w) / 2);
  function gorsel(b: Gorsel): Grup[] {
    const d = resimAl(b.path); if (!d) return []; const en0 = (G * b.en) / 100, boy0 = (en0 * b.h) / b.w, son = [...altYazi(b, G), ...cozumBos(b)];
    // Kırpılan uzun anlatım metin gibi akar: sayfa sonunda satır arasından bölünür, sayfada boşluk kalmaz.
    if (b.kesim?.length && boy0 > TAM * 0.18) { const c = [0, ...[...b.kesim].sort((x, y) => x - y), 1].filter((v, i, l) => !i || i === l.length - 1 || (v - l[i - 1]) * boy0 > 3), kx = kayma(b, en0, G); if (c.every((v, i) => !i || (v - c[i - 1]) * boy0 < TAM * 0.7)) return [{ id: b.id, tip: "metin", ust: Z * 0.8, p: [...c.slice(1).map((v, i) => { const u = c[i] * boy0, h = v * boy0 - u; return { h, draw: (x: number, y: number) => { doc.save().rect(x + kx, y, en0, h).clip(); doc.image(d, x + kx, y - u, { width: en0, height: boy0 }); doc.restore(); } }; }), ...son] }]; }
    const yap = (sinir: number): Piece[] => { const cerceve = S === "ilkokul" ? 8 : 0; let w = (G - cerceve * 2) * (b.en / 100), h = (w * b.h) / b.w; const m = Math.max(40, sinir - sum(son) - cerceve * 2); if (h > m) { w *= m / h; h = m; } const kx = kayma(b, w, G, cerceve); return [D.glue([{ h: h + cerceve * 2, draw: (x, y) => { if (cerceve) cizgi(() => doc.roundedRect(x + kx - 6, y + 2, w + 12, h + 12, 10), "#fcc419", 2.4); doc.image(d, x + kx, y + cerceve, { width: w, height: h }); } }, ...son])]; };
    return [{ id: b.id, tip: "gorsel", ust: Z * 0.8, p: yap(TAM * 0.92), kucult: yap }];
  }
  /** Kırpılan soru ya da bilgi, şablonun kendi çerçevesine konur ve sayfada bölünmez. */
  function cerceveli(b: Gorsel, tur: NonNullable<Gorsel["kutu"]>): Grup[] {
    const d = resimAl(b.path); if (!d) return []; let olcu = 0;
    const kur = (sinir: number): Grup => { const ic = (tam: number): Piece[] => { let w = Math.min(tam, (G * b.en) / 100), h = (w * b.h) / b.w; if (h > sinir) { w *= sinir / h; h = sinir; } olcu = h; const kx = kayma(b, w, tam); return [{ h, draw: (x, y) => carp(() => doc.image(d, x + kx, y, { width: w, height: h })) }, ...altYazi(b, tam), ...cozumBos(b)]; }, baslik = b.baslik ?? CERCEVELER[tur];
      return tur === "ornek" ? ornek({ id: b.id, t: "ornek", baslik, soru: "", cozum: "" }, ic) : kutu({ id: b.id, t: "kutu", tur, baslik, metin: "" }, ic); };
    const toplam = (g: Grup) => (g.c ? g.c.ust + g.c.alt : 0) + sum(g.p), sigdir = (h: number): Grup => { const fazla = toplam(kur(1e5)) - h, g = kur(Math.max(40, olcu - fazla)); return { ...g, sigdir }; };
    const g = kur(1e5); return [toplam(g) > TAM ? sigdir(TAM) : { ...g, sigdir }];
  }
  /** Görsel, çerçevenin rengiyle çarpılarak basılır; beyaz zemini renkli kutuda sırıtmaz. */
  const carp = (fn: () => void) => { (doc.page as unknown as { ext_gstates: Record<string, unknown> }).ext_gstates.GCarp = carpan; doc.save(); doc.addContent("/GCarp gs"); fn(); doc.restore(); };
  function formul(b: Extract<Blok, { t: "formul" }>): Grup {
    let z = Z * 1.3; const pay = S === "minimal" ? 0 : 36, tam = b.tex.trim().startsWith("\\displaystyle") ? b.tex : `\\displaystyle ${b.tex}`; let m = D.math(tam, z, R(METIN)); if (m && m.w > G - pay) { z = (z * (G - pay)) / m.w; m = D.math(tam, z, R(METIN)); }
    const ac = b.aciklama.trim() ? yaz(b.aciklama, G - pay, { z: Z * 0.88, align: "center", color: GRI }) : [], ic: Piece[] = m ? [{ h: m.up + m.dn, draw: (x, y) => m!.draw(x + (G - m!.w) / 2, y + m!.up) }] : yaz(b.tex, G, { align: "center" });
    const pd = S === "minimal" ? 3 : 10, h = sum(ic) + sum(ac) + (ac.length ? 5 : 0) + pd * 2; return { id: b.id, tip: "kutu", ust: Z * 0.8, p: [{ h, draw: (x, y) => { const bw = Math.min(G, Math.max(m?.w ?? G, ac.length ? G * 0.5 : 0) + 60), bx = x + (G - bw) / 2; if (S === "matfen") { zemin(() => doc.roundedRect(bx, y, bw, h, 4), "#fff9db"); cizgi(() => doc.roundedRect(bx, y, bw, h, 4), ana, 1.3); } else if (S === "modern") zemin(() => doc.rect(x, y, G, h), "#f4f6f8", "#c5ccd4"); else if (S === "premium") { hat(bx, y, bx + bw, y, "#b08d3c", 0.9); hat(bx, y + h, bx + bw, y + h, "#b08d3c", 0.9); } else if (S !== "minimal") zemin(() => doc.roundedRect(bx, y, bw, h, 12), "#fff3bf", "#e08600"); paint(ic, x, y + pd); paint(ac, x + pay / 2, y + pd + sum(ic) + 5); } }] };
  }
  const gruplar: Grup[] = e.doc.bloklar.flatMap((b): Grup[] => {
    switch (b.t) {
      case "baslik": return b.metin.trim() ? [baslik(b)] : [];
      case "paragraf": return b.metin.trim() ? [{ id: b.id, tip: "metin", ust: Z * 0.6, p: govde(b.metin, G) }] : [];
      case "liste": { const l = b.maddeler.filter((m) => m.trim()); return l.map((m, i) => ({ id: b.id, tip: "metin" as const, ust: i ? Z * 0.18 : Z * 0.6, p: madde(m, G - 6, b.sirali ? `${i + 1}.` : null, i).map((k) => ({ h: k.h, draw: (x: number, y: number) => k.draw(x + 6, y) })) })); }
      case "kutu": return b.metin.trim() || b.baslik.trim() ? [kutu(b)] : [];
      case "ornek": return b.soru.trim() || b.cozum.trim() ? [ornek(b)] : [];
      case "formul": return b.tex.trim() ? [formul(b)] : [];
      case "tablo": return b.satirlar.some((r) => r.some((c) => c.trim())) ? [tablo(b)] : [];
      case "gorsel": return b.kutu ? cerceveli(b, b.kutu) : gorsel(b);
      case "sayfa": return [{ id: b.id, tip: "sayfa", ust: 0, p: [] }];
    }
  });

  /* ---------- Sayfa zemini, üst bölüm ---------- */
  const adSatiri = (y: number, c = GRI) => { const z = 9, a = "Adı Soyadı:", s = "Sınıfı:", n = "No:", nokta = (x1: number, x2: number) => { doc.lineWidth(0.7).strokeColor(R("#9aa3ad")).dash(1.2, { space: 2 }).moveTo(x1, y + 10).lineTo(x2, y + 10).stroke().undash(); }; tek(a, X, y, 90, { z, bold: true, color: c }, D); nokta(X + en(a, z, true, t.font) + 5, X + G * 0.6); tek(s, X + G * 0.63, y, 60, { z, bold: true, color: c }, D); nokta(X + G * 0.63 + en(s, z, true, t.font) + 5, X + G * 0.81); tek(n, X + G * 0.84, y, 40, { z, bold: true, color: c }, D); nokta(X + G * 0.84 + en(n, z, true, t.font) + 5, X + G); };
  const logoCiz = (x: number, y: number, w: number, h: number) => { if (e.logo) doc.image(e.logo, x, y, { fit: [w, h], align: "right", valign: "center" }); }, lw = e.logo ? 78 : 0;
  const baslikP = (w: number, z: number, c: string, align: "left" | "center" = "left") => { let k = z, p = yaz(e.title, w, { bold: true, z: k, color: c, align }, B); while (p.length > 2 && k > z * 0.6) { k *= 0.9; p = yaz(e.title, w, { bold: true, z: k, color: c, align }, B); } return p; };
  const bulut = (x: number, y: number, k: number) => zemin(() => doc.circle(x, y, 11 * k).circle(x + 13 * k, y - 6 * k, 13 * k).circle(x + 28 * k, y, 11 * k).rect(x, y, 28 * k, 11 * k), "#ffffff");
  function ilkUst(): number { // Birinci sayfanın üst bölümünü çizer, içeriğin başladığı yeri döndürür.
    let y = TEPE;
    if (S === "modern") { doc.rect(0, 0, W, 7).fill(R(ana)); y = 42; const p = baslikP(G - lw - 10, 25, METIN); if (dersSinif) { tek(dersSinif.toLocaleUpperCase("tr"), X, y, G - lw, { z: 9, bold: true, color: ana }); y += 17; } paint(p, X, y); logoCiz(X + G - 70, 40, 70, 48); y += sum(p) + 2; if (e.topic) { const k = yaz(e.topic, G - lw, { z: 12, color: GRI }); paint(k, X, y); y += sum(k) + 2; } if (kisi) { tek(kisalt(kisi, G, 9), X, y + 3, G, { z: 9, color: GRI }, D); y += 17; } y = Math.max(y, e.logo ? 94 : 0) + 6; hat(X, y, X + G, y, "#c5ccd4", 0.8); y += 10; }
    else if (S === "renkli") { const p = baslikP(G - lw - 30, 29, ters(ana)), ek = e.topic ? yaz(e.topic, G - lw - 30, { z: 14, color: ters(ana) }, B) : [], h = 34 + (dersSinif ? 26 : 4) + sum(p) + sum(ek) + 24; if (!eko) { doc.save().rect(0, 0, W, h).clip(); zemin(() => doc.rect(0, 0, W, h), ana); zemin(() => doc.circle(W - 40, 8, 78), karis(ana, "#ffffff", 0.16)); zemin(() => doc.circle(W - 130, h + 14, 44), karis(ana, "#ffd43b", 0.55)); zemin(() => doc.circle(18, h - 4, 30), karis(ana, "#ffffff", 0.2)); doc.restore(); } else hat(0, h, W, h, ana, 3); y = 34; if (dersSinif) { const w = en(dersSinif, 11) + 22; doc.roundedRect(X, y, w, 20, 10).fill("#ffffff"); if (eko) cizgi(() => doc.roundedRect(X, y, w, 20, 10), ana); tek(dersSinif, X, y + 3, w, { z: 11, bold: true, align: "center", color: koyu(ana, 0.1) }); y += 28; } paint(p, X, y); paint(ek, X, y + sum(p)); if (e.logo) { doc.roundedRect(X + G - 76, 26, 76, 56, 10).fill("#ffffff"); logoCiz(X + G - 70, 31, 64, 46); } y = h + 12; if (kisi) { tek(kisalt(kisi, G, 10), X, y, G, { z: 10, bold: true, color: GRI }, D); y += 18; } }
    else if (S === "minimal") { y = 46; const p = baslikP(G - lw - 10, 19, "#111111"); paint(p, X, y); logoCiz(X + G - 70, 40, 70, 40); y += sum(p) + 2; const s = [dersSinif, e.topic, kisi].filter(Boolean).join("  |  "); if (s) { const k = yaz(s, G - lw, { z: 9, color: "#555555" }); paint(k, X, y); y += sum(k); } y = Math.max(y, e.logo ? 84 : 0) + 5; hat(X, y, X + G, y, "#111111", 1); y += 9; }
    else if (S === "premium") { const p = baslikP(G - lw - 50, 25, eko ? ana : "#ffffff"), ek = e.topic ? yaz(e.topic, G - lw - 50, { z: 12.5, color: eko ? "#8a6a1f" : "#f0d48a" }, B) : [], h = 22 + (dersSinif ? 18 : 0) + sum(p) + (ek.length ? sum(ek) + 5 : 0) + 20; y = TEPE - 18; zemin(() => doc.rect(X - 8, y, G + 16, h), ana, ana); cizgi(() => doc.rect(X - 3, y + 5, G + 6, h - 10), "#c9a34a", 0.8); let q = y + 20; if (dersSinif) { tek(dersSinif.toLocaleUpperCase("tr"), X + 14, q, G - lw - 30, { z: 9, bold: true, color: eko ? "#8a6a1f" : "#f0d48a" }); q += 17; } paint(p, X + 14, q); q += sum(p); paint(ek, X + 14, q + 4); if (e.logo) { doc.rect(X + G - 82, y + (h - 58) / 2, 72, 58).fill("#ffffff"); logoCiz(X + G - 78, y + (h - 50) / 2, 64, 50); } y += h + 10; if (kisi) { tek(kisalt(kisi, G, 10), X, y, G, { z: 10, align: "center", color: GRI }, B); y += 18; } }
    else if (S === "matfen") { const p = baslikP(G - lw - 34, 23, koyu(ana, 0.45)), h = Math.max(78, sum(p) + (e.topic ? 20 : 0) + (dersSinif ? 20 : 0) + 28); y = 34; zemin(() => doc.rect(X, y, G, h), tint(ana, 0.95)); if (!eko) kareli(X, y, G, h, tint(ana, 0.72)); cizgi(() => doc.rect(X, y, G, h), ana, 1.2); doc.rect(X, y, 8, h).fill(R(ana)); let q = y + (h - sum(p) - (e.topic ? 19 : 0) - (dersSinif ? 18 : 0)) / 2; if (dersSinif) { tek(dersSinif, X + 24, q, G - lw - 34, { z: 10, bold: true, color: ana }); q += 18; } paint(p, X + 24, q); q += sum(p); if (e.topic) tek(kisalt(e.topic, G - lw - 40, 11.5), X + 24, q + 3, G, { z: 11.5, color: GRI }, D); if (e.logo) { doc.rect(X + G - 82, y + 10, 72, h - 20).fill("#ffffff"); logoCiz(X + G - 78, y + 12, 64, h - 24); } y += h + 9; if (kisi) { tek(kisalt(kisi, G, 9), X, y, G, { z: 9, color: GRI }, D); y += 16; } }
    else { const p = baslikP(G - 150 - lw * 0.6, 30, eko ? ana : "#17456b"), ek = e.topic ? yaz(e.topic, G - 160, { z: 16, color: eko ? GRI : "#17456b" }, B) : [], h = Math.max(150, 30 + (dersSinif ? 26 : 0) + sum(p) + sum(ek) + 46); zemin(() => doc.rect(0, 0, W, h), "#cdebfb"); zemin(() => doc.circle(W - 74, 58, 27), "#ffd43b", "#e08600"); for (let i = 0; i < 12; i++) { const a = (Math.PI / 6) * i; doc.lineCap("round"); hat(W - 74 + Math.cos(a) * 34, 58 + Math.sin(a) * 34, W - 74 + Math.cos(a) * 43, 58 + Math.sin(a) * 43, "#fab005", 3); doc.lineCap("butt"); } if (!eko) { bulut(W - 178, 40, 0.9); bulut(W - 128, 104, 0.7); } zemin(() => doc.moveTo(0, h).lineTo(0, h - 18).bezierCurveTo(W * 0.2, h - 50, W * 0.36, h - 6, W * 0.55, h - 20).bezierCurveTo(W * 0.75, h - 36, W * 0.86, h - 12, W, h - 28).lineTo(W, h).closePath(), "#8ce99a", "#2f9e44"); y = 28; if (dersSinif) { const w = en(dersSinif, 13) + 26; doc.roundedRect(X, y, w, 23, 11).fill("#ffffff"); if (eko) cizgi(() => doc.roundedRect(X, y, w, 23, 11), ana, 1.5); tek(dersSinif, X, y + 3, w, { z: 13, bold: true, align: "center", color: "#e8590c" }); y += 29; } paint(p, X, y); paint(ek, X, y + sum(p)); if (e.logo) { doc.roundedRect(W - KENAR - 160 - 30, h - 74, 66, 46, 8).fill("#ffffff"); logoCiz(W - KENAR - 186, h - 71, 58, 40); } y = h + 9; if (kisi) { tek(kisalt(kisi, G, 11), X, y, G, { z: 11, bold: true, color: GRI }, D); y += 20; } }
    if (t.adAlani) { adSatiri(y + 2); y += 22; } return y;
  }
  const zeminCiz = (ilk: boolean) => {
    if (S === "premium") cizgi(() => doc.rect(24, 24, W - 48, H - 48), "#c9ab62", 0.6); if (S === "ilkokul") zemin(() => doc.moveTo(0, H).lineTo(0, H - 28).bezierCurveTo(W * 0.25, H - 56, W * 0.4, H - 18, W * 0.6, H - 30).bezierCurveTo(W * 0.8, H - 44, W * 0.9, H - 20, W, H - 34).lineTo(W, H).closePath(), "#8ce99a", "#2f9e44"); if (S === "renkli" && !eko) { zemin(() => doc.rect(0, H - 9, W, 9), ana); }
    if (ilk) return; const s = kisalt(t.ustBilgi || e.title.replace(/\$|\*\*/g, ""), G * 0.62, 8.5), r = kisalt(dersSinif, G * 0.34, 8.5);
    const c = S === "renkli" || S === "ilkokul" ? koyu(ana, 0.05) : GRI, y = S === "premium" ? 38 : S === "ilkokul" ? 20 : 28; tek(s, X, y, G, { z: 8.5, color: c, bold: S === "renkli" || S === "ilkokul" }, D); if (r) tek(r, X, y, G, { z: 8.5, color: c, align: "right" }, D); if (S === "renkli") hat(X, y + 14, X + G, y + 14, ana, 2); else if (S === "premium") hat(X, y + 14, X + G, y + 14, "#b08d3c", 0.8); else if (S !== "ilkokul") hat(X, y + 14, X + G, y + 14, S === "matfen" ? ana : "#c5ccd4", S === "matfen" ? 1 : 0.6);
  };
  const altCiz = (i: number, n: number) => {
    const no = String(i + 1), y = H - { modern: 38, renkli: 37, minimal: 34, premium: 46, matfen: 36, ilkokul: 26 }[S], c = S === "ilkokul" ? "#1b5e2a" : GRI, yan = t.altBilgi; if (S === "modern" || S === "matfen") hat(X, y - 7, X + G, y - 7, S === "matfen" ? ana : "#c5ccd4", S === "matfen" ? 1 : 0.6);
    if (yan) tek(kisalt(yan, G - 90, 8), X, y, G, { z: 8, color: c }, D); if (!t.sayfaNo) return;
    if (S === "renkli" || S === "ilkokul") { const r = S === "ilkokul" ? 15 : 12, cx = X + G - r, cy = S === "ilkokul" ? H - 34 : y + 4, k = S === "ilkokul" ? "#e8590c" : ana; doc.circle(cx, cy, r).fill(eko ? "#ffffff" : R(k)); if (eko) cizgi(() => doc.circle(cx, cy, r), k, 1.2); tek(no, cx - r, cy - (S === "ilkokul" ? 9.5 : 8), r * 2, { z: S === "ilkokul" ? 14 : 11.5, bold: true, align: "center", color: ters(k) }); }
    else if (S === "premium") { if (!yan) { hat(W / 2 - 36, y + 5, W / 2 - 14, y + 5, "#b08d3c"); hat(W / 2 + 14, y + 5, W / 2 + 36, y + 5, "#b08d3c"); } tek(no, X, y - 1, G, { z: 10, bold: true, align: yan ? "right" : "center", color: ana }); } else tek(S === "minimal" ? no : `${no} / ${n}`, X, y, G, { z: 8.5, bold: S === "matfen", align: "right", color: S === "matfen" ? ana : GRI }, D);
  };

  /* ---------- Yerleştirme ---------- */
  // Zeminin üstünde, içeriğin altında kalır.
  const filigranCiz = () => { if (!t.filigran) return; const z = Math.min(90, (Math.hypot(W, H) * 0.62) / Math.max(4, t.filigran.length) / 0.55); doc.save(); doc.rotate(-Math.atan2(H, W) * 57.2958, { origin: [W / 2, H / 2] }); doc.font("NotoSans-B").fontSize(z).fillColor("#000").fillOpacity(0.06); doc.text(t.filigran, W / 2 - doc.widthOfString(t.filigran) / 2, H / 2 - z * 0.6, { lineBreak: false }); doc.restore(); doc.fillOpacity(1); };
  let y = 0, bosSayfa = true, son = ""; const yeniSayfa = () => { const ilk = doc.bufferedPageRange().count === 0; doc.addPage({ size: [W, H], margin: 0 }); zeminCiz(ilk); filigranCiz(); y = ilk ? ilkUst() : TEPE; bosSayfa = true; }; yeniSayfa();
  const cH = (g: Grup) => (g.c ? g.c.ust + g.c.alt : 0) + (g.bas?.h ?? 0), boy = (g: Grup) => cH(g) + sum(g.p);
  /** Bölümün sayfada başlayabilmesi için gereken en az yer. */
  const enAz = (i: number): number => { const g = gruplar[i]; if (!g || g.tip === "sayfa") return 0; const b = boy(g); if (g.tip === "baslik") return g.ust + b + enAz(i + 1); if (g.tip === "gorsel" || g.sigdir) return g.ust + b * 0.8; if (g.tip === "tablo") return g.ust + (b <= TAM ? b : cH(g) + sum(g.p.slice(0, 2))); if (g.tip === "kutu") return g.ust + (b <= TAM * 0.45 ? b : cH(g) + sum(g.p.slice(0, 5))); return g.ust + sum(g.p.slice(0, g.p.length <= 3 ? 3 : 2)); };
  const ciz = (g: Grup, p: Piece[], ilk: boolean, sonu: boolean) => {
    const c = g.c, h = sum(p) + cH(g), x = X; if (e.isaret && g.id !== son) { doc.addNamedDestination(`b-${g.id}`, "XYZ", x, Math.max(0, y - 2), null as never); son = g.id; } if (ilk && g.ad) doc.outline.addItem(g.ad.slice(0, 120));
    if (c) { c.ciz(x, y, G, h, ilk, sonu); paint(p, x + c.sol, y + c.ust); } else { if (g.bas) g.bas.draw(x, y); paint(p, x, y + (g.bas?.h ?? 0)); } y += h; bosSayfa = false;
  };
  while (gruplar.at(-1)?.tip === "sayfa") gruplar.pop(); // sonda boş sayfa kalmasın
  gruplar.forEach((g, i) => {
    if (g.tip === "sayfa") { if (!bosSayfa) yeniSayfa(); return; }
    let ust = bosSayfa ? Math.min(g.ust, doc.bufferedPageRange().count === 1 ? 13 : 4) : g.ust; const kal = () => DIP - y - ust, gec = () => { yeniSayfa(); ust = 0; };
    if (g.tip === "baslik") { const ihtiyac = Math.min(TAM, enAz(i) - g.ust); if (ihtiyac > kal() && !bosSayfa) gec(); y += ust; ciz(g, g.p, true, true); return; }
    if (g.sigdir) { let q = g; if (boy(q) > kal()) { if (!bosSayfa && kal() < boy(q) * 0.8) gec(); if (boy(q) > kal()) q = g.sigdir(kal()); } y += ust; ciz(q, q.p, true, true); return; }
    if (g.tip === "gorsel") { let p = g.p; if (sum(p) > kal()) { const k = kal(); if (k >= sum(p) * 0.75 || bosSayfa) p = g.kucult!(Math.max(60, k)); else { gec(); if (sum(p) > kal()) p = g.kucult!(kal()); } } y += ust; ciz(g, p, true, true); return; }
    let p = g.p, ilk = true; for (let tur = 0; p.length && tur < 500; tur++) {
      const h = sum(p) + cH(g); if (h <= kal() + 0.5) { y += ust; ciz(g, p, ilk, true); break; }
      // Tablo ve kutu bir sayfaya sığıyorsa bölünmez; yalnızca çok uzun kutu, sayfada geniş yer varsa ikiye ayrılır.
      if (!bosSayfa && ((g.tip === "tablo" && h <= TAM) || (g.tip === "kutu" && h <= TAM && (kal() < TAM * 0.4 || h < TAM * 0.45)))) { gec(); continue; }
      let k = 0, u = cH(g); while (k < p.length && u + p[k].h <= kal()) u += p[k++].h; const az = g.tip === "tablo" ? 1 : g.c ? Math.min(4, p.length) : 2;
      if (g.tip !== "tablo" && p.length - k === 1 && k > az) k--; // son satır yeni sayfada tek kalmasın
      if (k < az) { if (!bosSayfa) { gec(); continue; } k = Math.max(1, k); }
      y += ust; ciz(g, p.slice(0, k), ilk, false); p = p.slice(k); while (p.length && p[0].h > 0 && p[0].h === Z * 0.5 && p.length > 1) p = p.slice(1); ilk = false; if (p.length) gec();
    }
  });
  const n = doc.bufferedPageRange().count; for (let i = 0; i < n; i++) { doc.switchToPage(i); altCiz(i, n); } doc.end(); return { pdf: await end, sayfa: n };
}
export const kutuAdi = (t: KutuTur) => KUTULAR[t];
