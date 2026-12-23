import path from "node:path";
import PDFDocument from "pdfkit";
import { CELL, CODE_H, CODE_X, CODE_Y, codeText, CORNERS, encodeCode, FID, formLayout, R, type FormSpec } from "./form";
const MM = 72 / 25.4;
interface Head { title: string; school: string; subject: string }
export const renderForm = (spec: FormSpec, o: Head) => renderForms([{ spec, booklet: "" }], o);
export async function renderForms(all: { spec: FormSpec; booklet: string }[], o: Head): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: 0, autoFirstPage: false, info: { Title: `${o.title} optik form`, Creator: "Testodak" } }), chunks: Buffer[] = [], end = new Promise<Buffer>((ok, no) => { doc.on("data", (c) => chunks.push(c)); doc.on("end", () => ok(Buffer.concat(chunks))); doc.on("error", no); });
  const dir = path.join(process.cwd(), "assets/fonts"); doc.registerFont("n", path.join(dir, "NotoSans_400Regular.ttf")); doc.registerFont("b", path.join(dir, "NotoSans_700Bold.ttf")); for (const { spec: f, booklet } of all) {
  doc.addPage(); doc.scale(MM);
  const L = formLayout(f), T = (s: string, x: number, y: number, z: number, p: { b?: boolean; c?: string; w?: number; a?: "left" | "center" | "right" } = {}) => { doc.font(p.b ? "b" : "n").fontSize(z).fillColor(p.c ?? "#000"); let t = s; if (p.w) while (t.length > 1 && doc.widthOfString(t) > p.w) t = t.slice(0, -2) + "…"; const w = doc.widthOfString(t); doc.text(t, p.a === "center" ? x - w / 2 : p.a === "right" ? x - w : x, y, { lineBreak: false, baseline: "alphabetic" }); };
  for (const [x, y] of CORNERS) doc.rect(x - FID / 2, y - FID / 2, FID, FID).fill("#000");
  encodeCode(f.kod).forEach((b, i) => { if (b) doc.rect(CODE_X + i * CELL, CODE_Y - CODE_H / 2, CELL + 0.02, CODE_H).fill("#000"); });
  T(o.title, 13, 28, 5, { b: true, w: 130 }); T([o.school, o.subject].filter(Boolean).join(", "), 13, 33.5, 3.2, { c: "#333", w: 130 }); if (booklet) T(`${booklet} kitapçığı`, 197, 33.5, 4, { b: true, a: "right" }); T(`Form ${codeText(f.kod)}`, 197, 28, 3, { a: "right", c: "#333" });
  const box = (l: string, x: number, w: number) => { doc.lineWidth(0.25).strokeColor("#444").roundedRect(x, 37, w, 9, 1).stroke(); T(l, x + 1.5, 40, 2.4, { c: "#444" }); }; box("Ad soyad", 13, 112); box("Sınıf", 128, 30); box("İmza", 161, 36);
  const W = f.digits * 6; T("Öğrenci numarası", 14, 50.2, 2.8, { b: true }); for (let d = 0; d < f.digits; d++) doc.lineWidth(0.25).strokeColor("#444").rect(L.gridX - 3 + d * 6, 51.3, 6, 4.7).stroke();
  if (f.booklets.length) T("Kitapçık", L.bookletX, 54.5, 2.8, { b: true, a: "center" });
  const ix = Math.max(14 + W + (f.booklets.length ? 20 : 8), 92), tips = ["Kurşun kalem kullanın, yuvarlağı tamamen doldurun.", "Her soruda tek seçenek işaretleyin.", "Değiştirirken eski işareti iyice silin.", "Numaranızı ilk kutudan başlayarak yazıp işaretleyin.", ...(f.booklets.length ? ["Kitapçık türünüzü işaretlemeyi unutmayın."] : []), "Köşe karelerine ve üst şeride yazmayın."];
  T("İşaretleme", ix, 57, 3.4, { b: true }); tips.forEach((s, i) => { doc.circle(ix + 0.8, 62.2 + i * 5.2, 0.5).fill("#000"); T(s, ix + 3, 63.2 + i * 5.2, 3, { w: 197 - ix - 3 }); });
  const ey = 66 + tips.length * 5.2 + 4, C = (x: number, on: 0 | 1 | 2) => { doc.lineWidth(0.3).strokeColor("#333"); if (on === 1) doc.circle(x, ey, R).fillAndStroke("#000", "#333"); else doc.circle(x, ey, R).stroke(); if (on === 2) doc.lineWidth(0.4).moveTo(x - 1.3, ey - 1.3).lineTo(x + 1.3, ey + 1.3).moveTo(x + 1.3, ey - 1.3).lineTo(x - 1.3, ey + 1.3).stroke(); };
  C(ix + 3, 1); T("Doğru", ix + 7, ey + 1, 3); C(ix + 26, 2); T("Yanlış", ix + 30, ey + 1, 3);
  doc.lineWidth(0.25).strokeColor("#888").moveTo(13, 122).lineTo(197, 122).stroke(); T("Cevaplar", 13, 120, 3.4, { b: true });
  for (const x of L.groups) for (const b of x.bubbles) { doc.lineWidth(0.3).strokeColor("#333").circle(b.x, b.y, R).stroke(); T(b.label, b.x, b.y + 0.95, 2.6, { a: "center", c: "#8a8a8a" }); }
  L.cols.forEach((c, k) => { for (let r = 0; r < c.rows; r++) { const i = k * 25 + r, y = L.answersY + r * 6; T(`${i + 1}.`, c.x + 6.5, y + 1.1, 3.1, { b: true, a: "right" }); if (f.rows[i].k === "yok") T("kâğıda yazın", c.x + 9, y + 1, 2.7, { c: "#555" }); if (r && r % 5 === 0) doc.lineWidth(0.12).strokeColor("#aaa").moveTo(c.x, y - 3).lineTo(c.x + 38, y - 3).stroke(); } });
  T("testodak", 105, 285, 2.8, { a: "center", c: "#777" });
  }
  doc.end(); return end;
}
