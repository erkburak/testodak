import path from "node:path";
import PDFDocument from "pdfkit";
import { ISTANBUL } from "../soru";
import { who, yuzde, type Group, type Report } from "./hesap";
import type { ReportHead, StudentReport } from "./veri";
const W = 595.28, H = 841.89, M = 42, IN = W - 2 * M, PINE = "#0e6655", INK = "#16233b", SOFT = "#55617a", LINE = "#d9d9cf", day = (d: string) => ISTANBUL(d, { day: "numeric", month: "long", year: "numeric" }), num = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
interface Head { school: string; teacher: string }
function page(title: string) {
  const doc = new PDFDocument({ size: "A4", margin: 0, bufferPages: true, info: { Title: title, Creator: "Testodak" } }), chunks: Buffer[] = [], end = new Promise<Buffer>((ok, no) => { doc.on("data", (c) => chunks.push(c)); doc.on("end", () => ok(Buffer.concat(chunks))); doc.on("error", no); });
  const dir = path.join(process.cwd(), "assets/fonts"); doc.registerFont("n", path.join(dir, "NotoSans_400Regular.ttf")); doc.registerFont("b", path.join(dir, "NotoSans_700Bold.ttf")); let y = M;
  const fit = (s: string, w: number) => { let t = s; if (doc.widthOfString(t) <= w) return t; while (t.length > 1 && doc.widthOfString(t + "…") > w) t = t.slice(0, -1); return t.trimEnd() + "…"; };
  const T = (s: string, x: number, z: number, o: { b?: boolean; c?: string; w?: number; a?: "right" | "center"; y?: number } = {}) => { doc.font(o.b ? "b" : "n").fontSize(z).fillColor(o.c ?? INK); const t = fit(s, o.w ?? IN), w = doc.widthOfString(t); doc.text(t, o.a === "right" ? x + (o.w ?? 0) - w : o.a === "center" ? x + ((o.w ?? 0) - w) / 2 : x, (o.y ?? y) + z, { lineBreak: false, baseline: "alphabetic" }); };
  const need = (h: number) => { if (y + h > H - M - 14) { doc.addPage(); y = M; return true; } return false; };
  const k = {
    doc, T, need, get y() { return y; }, set y(v: number) { y = v; },
    head(t: string, sub: string, h: Head) { T([h.school, h.teacher].filter(Boolean).join(", "), M, 9, { c: SOFT }); y += 16; T(t, M, 19, { b: true }); y += 27; T(sub, M, 10, { c: SOFT }); y += 19; doc.lineWidth(1.2).strokeColor(PINE).moveTo(M, y).lineTo(W - M, y).stroke(); y += 16; },
    h2(t: string, after = 60) { need(26 + after); T(t, M, 12.5, { b: true }); y += 22; },
    tiles(l: [string, string][]) { const w = IN / l.length; l.forEach(([a, b], i) => { T(a, M + i * w, 9, { c: SOFT, w: w - 8 }); T(b, M + i * w, 18, { b: true, w: w - 8, y: y + 13 }); }); y += 50; },
    /** Tek renkli yatay çubuklar; değer her zaman yazılıdır. */
    bars(l: { name: string; pct: number | null; note?: string }[]) { const lw = 190, bw = IN - lw - 100; for (const x of l) { need(18); T(x.name, M, 9, { w: lw - 8 }); doc.roundedRect(M + lw, y + 2.5, bw, 7, 2).fill("#ecece5"); if (x.pct) doc.roundedRect(M + lw, y + 2.5, Math.max(2, (bw * x.pct) / 100), 7, 2).fill(PINE); T(yuzde(x.pct), M + lw + bw + 8, 9, { b: true, w: 38, a: "right" }); if (x.note) T(x.note, M + lw + bw + 50, 8, { c: SOFT, w: 50, a: "right" }); y += 17; } y += 10; },
    cols(l: { label: string; n: number }[]) { need(110); const m = Math.max(1, ...l.map((x) => x.n)), w = IN / l.length, h = 70; l.forEach((x, i) => { const b = (h * x.n) / m, cx = M + i * w; if (x.n) doc.roundedRect(cx + w / 2 - 20, y + 12 + h - b, 40, b, 3).fill(PINE); T(String(x.n), cx, 9, { b: true, w, a: "center", y: y + h - b }); T(x.label, cx, 9, { c: SOFT, w, a: "center", y: y + h + 16 }); }); doc.lineWidth(0.7).strokeColor(LINE).moveTo(M, y + 12 + h).lineTo(W - M, y + 12 + h).stroke(); y += h + 40; },
    table(hd: string[], ws: number[], rows: string[][], left = 1) { const tot = ws.reduce((a, b) => a + b, 0), cw = ws.map((w) => (w / tot) * IN), row = (r: string[], b: boolean) => { let x = M; r.forEach((c, i) => { T(c, x + (i < left ? 0 : 2), 8.5, { b, c: b ? SOFT : INK, w: cw[i] - 6, ...(i >= left ? { a: "right" as const } : {}) }); x += cw[i]; }); y += 13; doc.lineWidth(b ? 0.8 : 0.35).strokeColor(b ? SOFT : LINE).moveTo(M, y).lineTo(W - M, y).stroke(); y += 3.5; }; need(34); row(hd, true); for (const r of rows) { if (need(17)) row(hd, true); row(r, false); } y += 10; },
    finish() { const n = doc.bufferedPageRange().count; for (let i = 0; i < n; i++) { doc.switchToPage(i); T(`${i + 1} / ${n}`, M, 8, { c: SOFT, w: IN, a: "right", y: H - 32 }); T("testodak", M, 8, { c: SOFT, y: H - 32 }); } doc.end(); return end; },
  }; return k;
}
const gr = (l: Group[]) => l.map((x) => ({ name: x.name, pct: x.pct, note: `${x.items} soru` }));
export function reportPdf(h: ReportHead, r: Report, cls: string | null, o: Head) {
  const p = page(`${h.title} raporu`), last = r.rows.map((x) => x.at).sort().at(-1); p.head(h.title, ["Sınıf başarı raporu", h.subject, cls, last && day(last)].filter(Boolean).join(", "), o);
  p.tiles([["Sonuç", String(r.rows.length)], ["Ortalama", yuzde(r.avg)], ["Ortanca", yuzde(r.median)], ["En yüksek", yuzde(r.best)], ["En düşük", yuzde(r.worst)]]); if (r.waiting) { p.T(`${r.waiting} sonucun değerlendirmesi sürüyor; ortalamalara katılmadı.`, M, 9, { c: SOFT }); p.y += 20; }
  if (r.graded) { p.h2("Puan dağılımı (öğrenci sayısı)", 100); p.cols(r.bins); } if (r.classes.length > 1) { p.h2("Sınıf ortalamaları"); p.bars(r.classes.map((c) => ({ name: c.name, pct: c.pct, note: `${c.n} öğrenci` }))); }
  p.h2("Konu başarısı"); p.bars(gr(r.topics)); if (r.objectives.length) { p.h2("Kazanım başarısı"); p.bars(gr(r.objectives)); }
  p.h2("Soru başarısı"); p.table(["Soru", "Konu", "Cevap", "Başarı", "Boş", "Verilen cevaplar"], [6, 32, 9, 10, 7, 36], r.items.map((i) => [`${i.n}.`, i.topic ?? "-", i.answer === "*" ? "İptal" : i.answer || "Yazılı", yuzde(i.pct), String(i.blank), i.options.map((x) => `${x}: ${i.dist[x] ?? 0}`).join("   ") || "-"]), 2);
  p.h2("Öğrenci sonuçları"); p.table(["Öğrenci", "Numara", "Sınıf", "D / Y / B", "Puan", "Başarı", "Sıra"], [34, 12, 12, 14, 12, 10, 7], r.rows.map((s) => [who(s), s.no ?? "-", s.cls ?? "-", `${s.correct} / ${s.wrong} / ${s.blank}`, num(s.score), yuzde(s.pct), s.rank ? String(s.rank) : "-"]), 1); return p.finish();
}
/** Her öğrenci için bir sayfa: sınıfa dağıtılacak sonuç belgesi. Başka öğrencinin bilgisi yer almaz. */
export function cardsPdf(h: ReportHead, r: Report, o: Head, topics: (id: string) => Group[]) {
  const p = page(`${h.title} öğrenci sonuçları`); r.rows.forEach((s, i) => {
    if (i) { p.doc.addPage(); p.y = M; } p.head(who(s), [h.title, h.subject, s.cls, s.no && `No ${s.no}`, day(s.at)].filter(Boolean).join(", "), o); p.tiles([["Puan", `${num(s.score)} / ${num(s.max)}`], ["Başarı", yuzde(s.pct)], ["Doğru", String(s.correct)], ["Yanlış", String(s.wrong)], ["Boş", String(s.blank)]]);
    if (s.pending) { p.T(`${s.pending} cevabın değerlendirmesi sürüyor; puan değişebilir.`, M, 9, { c: SOFT }); p.y += 20; } p.h2("Konu başarısı"); p.bars(gr(topics(s.id)));
    p.h2("Cevaplar"); const l = r.items.filter((x) => s.per[x.id]), n = 3, k = Math.ceil(l.length / n), cell = (x?: (typeof l)[number]) => { if (!x) return ["", "", "", ""]; const a = s.per[x.id]; return [`${x.n}.`, x.answer === "*" ? "İptal" : x.answer || "-", a.blank ? "Boş" : a.a === "*" ? "Çift" : a.a || "Yazılı", a.r === null ? "Bekliyor" : a.r >= 1 ? "Doğru" : a.r > 0 ? yuzde(Math.round(a.r * 100)) : a.blank ? "Boş" : "Yanlış"]; };
    p.table(Array.from({ length: n }, () => ["Soru", "Doğrusu", "Verilen", "Sonuç"]).flat(), Array.from({ length: n }, () => [6, 9, 9, 10]).flat(), Array.from({ length: k }, (_, q) => Array.from({ length: n }, (_, c) => cell(l[q + c * k])).flat()), 0);
  }); return p.finish();
}
export function studentPdf(s: StudentReport, o: Head) {
  const p = page(`${who(s)} gelişim raporu`), l = s.rows.filter((r) => r.pct !== null); p.head(who(s), ["Öğrenci gelişim raporu", s.cls, s.no && `No ${s.no}`].filter(Boolean).join(", "), o); p.tiles([["Sınav", String(s.rows.length)], ["Ortalama", yuzde(s.avg === null ? null : Math.round(s.avg * 10) / 10)], ["İlk sınav", yuzde(l[0]?.pct ?? null)], ["Son sınav", yuzde(l.at(-1)?.pct ?? null)]]);
  p.h2("Sınavlara göre başarı"); p.bars(s.rows.map((r) => ({ name: `${r.title}`, pct: r.pct, note: ISTANBUL(r.at, { day: "2-digit", month: "2-digit", year: "2-digit" }) }))); p.h2("Konu başarısı"); p.bars(gr(s.topics)); if (s.objectives.length) { p.h2("Kazanım başarısı"); p.bars(gr(s.objectives)); } return p.finish();
}
