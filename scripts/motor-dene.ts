// Kullanım: npx tsx scripts/motor-dene.ts dosya.pdf [--ciz] [--maske=4] [--ocr]
// Sayfa render'ı test-output/.cache altında saklanır; --ciz işaretli sayfaları ve kırpılmış soruları yazar.
import fs from "node:fs"; import path from "node:path";
import { createCanvas, loadImage, type Canvas } from "@napi-rs/canvas";
import { cropRegions, openPdf, renderImage, renderPdfPage } from "../src/lib/pdf/render";
import { detectQuestions } from "../src/lib/pdf/segment";
import type { PageData } from "../src/lib/pdf/types";
const f = process.argv[2], has = (a: string) => process.argv.includes(a), ocr = has("--ocr");
const name = path.basename(f).replace(/\.\w+$/, ""), cache = path.join(`test-output/.cache-${process.env.SURUM ?? "4"}`, name);
type P = PageData & { scale: number; canvas?: Canvas };
let pages: P[] = [];
if (fs.existsSync(cache + "/ok")) for (const j of JSON.parse(fs.readFileSync(cache + "/ok", "utf8"))) {
  const b = fs.readFileSync(`${cache}/${j.no}.ink`); pages.push({ ...j, ink: { ...j.ink, data: new Uint8Array(b) } });
} else {
  fs.mkdirSync(cache, { recursive: true });
  const data = fs.readFileSync(f);
  if (f.endsWith(".pdf")) { const doc = await openPdf(data); for (let i = 1; i <= doc.numPages; i++) pages.push(await renderPdfPage(doc, i, { ocr })); }
  else pages = [await renderImage(data, 1, { ocr: true })];
  for (const p of pages) { fs.writeFileSync(`${cache}/${p.no}.ink`, p.ink.data); fs.writeFileSync(`${cache}/${p.no}.png`, await p.canvas!.encode("png")); }
  fs.writeFileSync(cache + "/ok", JSON.stringify(pages.map(({ canvas: _c, ink, ...r }) => ({ ...r, ink: { cols: ink.cols, rows: ink.rows } }))));
}
const t1 = Date.now(), res = detectQuestions(pages);
console.log("\n##", name, Date.now() - t1, "ms, soru", res.questions.length, "sütun", res.columns, "anahtar", res.answerKeyFound);
console.log(res.questions.map((q) => `${q.test}:${q.number}[${q.options.map((o) => o.label).join("")}|${q.answer ?? "-"}|${q.cropConfidence}|s${q.regions.map((r) => r.page).join("+")}${q.sharedRegions.length ? "*" : ""}]`).join(" "));
if (res.warnings.length) console.log(res.warnings.join("\n"));
const out = path.join("test-output", name);
const mk = process.argv.find((a) => a.startsWith("--maske="));
if (mk) { const p = pages.find((x) => x.no === +mk.slice(8))!, c = createCanvas(p.ink.cols, p.ink.rows), x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 9999, 9999); x.fillStyle = "#000"; p.ink.data.forEach((v, i) => { if (v) x.fillRect(i % p.ink.cols, Math.floor(i / p.ink.cols), 1, 1); }); fs.writeFileSync(`test-output/maske-${name}-${p.no}.png`, await c.encode("png")); }
if (has("--ciz")) {
  fs.mkdirSync(out, { recursive: true });
  const map = new Map<number, { canvas: Canvas; scale: number }>();
  for (const p of pages) { const im = await loadImage(`${cache}/${p.no}.png`), c = createCanvas(im.width, im.height); c.getContext("2d").drawImage(im, 0, 0); map.set(p.no, { canvas: c, scale: p.scale }); }
  await Promise.all(pages.map(async (p) => {
    const src = map.get(p.no)!.canvas, c = createCanvas(src.width / 2, src.height / 2), x = c.getContext("2d"), s = p.scale / 2; x.drawImage(src, 0, 0, c.width, c.height); x.lineWidth = 2; x.font = "bold 20px sans-serif";
    for (const q of res.questions) for (const [rs, col] of [[q.sharedRegions, "#2563eb"], [q.regions, "#e11d48"]] as const) for (const r of rs) if (r.page === p.no) { x.strokeStyle = x.fillStyle = col; x.strokeRect(r.x * s, r.y * s, r.w * s, r.h * s); if (col === "#e11d48") x.fillText(String(q.number), r.x * s + r.w * s + 2, r.y * s + 20); }
    fs.writeFileSync(path.join(out, `sayfa-${p.no}.jpg`), await c.encode("jpeg", 70));
  }));
  await Promise.all(res.questions.map(async (q) => fs.writeFileSync(path.join(out, `t${q.test}-s${q.number}.jpg`), await cropRegions(q.regions, map).encode("jpeg", 85))));
}
