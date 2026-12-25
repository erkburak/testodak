import { createCanvas } from "@napi-rs/canvas";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { renderExam, type PdfItem } from "../src/lib/exam-pdf/render";
import { BOSLUKLAR, examSettings } from "../src/lib/sinav";
const OLCEK = 3, MM = (OLCEK * 72) / 25.4;
/** Sayfadaki yazılı bantlar arasındaki en büyük boşluklar (mm), yukarıdan aşağı. */
async function bosluklar(pdf: Buffer, enAz: number, sayfa = 1) {
  const d = await getDocument({ data: new Uint8Array(pdf) }).promise, p = await d.getPage(sayfa), v = p.getViewport({ scale: OLCEK }), c = createCanvas(Math.ceil(v.width), Math.ceil(v.height)), g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); await p.render({ canvas: c as never, viewport: v }).promise;
  const px = g.getImageData(0, 0, c.width, c.height).data, out: number[] = []; let bos = 0, basladi = false;
  for (let y = 0; y < c.height; y++) { let dolu = false; for (let x = 0; x < c.width && !dolu; x += 2) dolu = px[(y * c.width + x) * 4] < 150; if (dolu) { if (basladi && bos / MM > enAz) out.push(bos / MM); basladi = true; bos = 0; } else bos++; }
  await d.loadingTask.destroy(); return out;
}
const gorsel = (pay: number) => { const c = createCanvas(700, 200), g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 700, 200); g.fillStyle = "#000"; g.fillRect(0, pay, 700, 200 - 2 * pay); return c.toBuffer("image/png"); };
const kirpim = (i: number, type = "coktan_secmeli") => ({ points: 5, optionOrder: "", answer: "A", q: { id: `g${i}`, type, body: "", options: [], answer: "A", explanation: "", extra: {}, images: [{ path: `p${i}`, width: 700, height: 200, kind: "orijinal" }], use_image: true } }) as unknown as PdfItem;
const yazi = (i: number) => ({ points: 5, optionOrder: "ABCD", answer: "A", q: { id: `y${i}`, type: "coktan_secmeli", body: "HANGİSİ DOĞRUDUR", options: ["BİR", "İKİ", "ÜÇ", "DÖRT"].map((body, k) => ({ label: "ABCD"[k], body })), answer: "A", explanation: "", extra: {}, images: [], use_image: false } }) as unknown as PdfItem;
const taban = { title: "Ölçü", grade: null, subject: null, duration: null, mode: "sinav" as const }, ayar = (o: object) => examSettings.parse({ sutun: 1, sayfaNo: false, sutunCizgisi: false, alanlar: [], resmi: { metin: "" }, ...o });
describe("kâğıttaki soru boşluğu", () => {
  it("kırpılan sorularda seçilen milimetre, görselin kendi beyaz payından bağımsız basılır", async () => {
    await Promise.all([...BOSLUKLAR, 7, 33, 73].map(async (mm) => { const b = await bosluklar(await renderExam({ ...taban, settings: ayar({ bosluk: mm }), items: [kirpim(0), kirpim(1), kirpim(2)], images: new Map([gorsel(0), gorsel(12), gorsel(24)].map((d, i) => [`p${i}`, d])) }), 5); expect(b).toHaveLength(2); for (const x of b) expect(Math.abs(x - mm), `${mm} mm yerine ${x.toFixed(2)}`).toBeLessThan(0.5); }));
  }, 60000);
  it("yazılı sorularda ve soruya özel boşlukta ölçü tutar", async () => {
    const b = await bosluklar(await renderExam({ ...taban, settings: ayar({ bosluk: 15, bosluklar: { y1: 40 } }), items: [yazi(0), yazi(1), yazi(2)], images: new Map() }), 10); expect(b).toHaveLength(2); expect(Math.abs(b[0] - 15), String(b)).toBeLessThan(0.5); expect(Math.abs(b[1] - 40), String(b)).toBeLessThan(0.5);
  }, 30000);
  it("yazarak yanıtlanan sorunun çözüm yeri sayfa sonunda da korunur", async () => {
    const items = Array.from({ length: 5 }, (_, i) => kirpim(i, "acik_uclu")), pdf = await renderExam({ ...taban, settings: ayar({ bosluk: 50 }), items, images: new Map(items.map((_, i) => [`p${i}`, gorsel(0)])) });
    const d = await getDocument({ data: new Uint8Array(pdf) }).promise; expect(d.numPages).toBe(2); await d.loadingTask.destroy(); expect(await bosluklar(pdf, 5)).toHaveLength(2);
  }, 30000);
  it("öğretmen adı yalnızca son sayfada, sağ altta basılır; kapanış yazısı üstünde durur", async () => {
    for (const n of [1, 9]) for (const sutun of [1, 2]) { const items = Array.from({ length: n }, (_, i) => kirpim(i)), d = await getDocument({ data: new Uint8Array(await renderExam({ ...taban, settings: ayar({ bosluk: 40, sutun, sayfaNo: true, imza: true, ogretmen: "Işıl Çağrı Öğüt", kapanis: "Başarılar dilerim." }), items, images: new Map(items.map((_, i) => [`p${i}`, gorsel(0)])) })) }).promise;
      for (let s = 1; s <= d.numPages; s++) { const l = (await (await d.getPage(s)).getTextContent()).items.flatMap((x) => ("str" in x && x.str.trim() ? [{ t: x.str, x: x.transform[4] + x.width, y: x.transform[5] }] : [])), ad = l.filter((x) => x.t.includes("Işıl Çağrı Öğüt")), son = l.find((x) => /dilerim/.test(x.t)); if (s < d.numPages) { expect(ad).toHaveLength(0); continue; } expect(ad).toHaveLength(1); expect(Math.abs(ad[0].x - 559.28)).toBeLessThan(1); expect(ad[0].y).toBeLessThan(40); expect(son!.y).toBeGreaterThan(ad[0].y + 8); expect(son!.y).toBeLessThan(80); }
      await d.loadingTask.destroy(); }
  }, 60000);
  it("son sayfadaki sorular sütunlara sırayla ve dengeli dağılır", async () => {
    for (const [n, sutun, beklenen] of [[2, 2, [1, 1]], [5, 2, [3, 2]], [5, 3, [2, 2, 1]], [10, 2, null], [11, 2, null]] as const) { const items = Array.from({ length: n }, (_, i) => kirpim(i)), d = await getDocument({ data: new Uint8Array(await renderExam({ ...taban, settings: ayar({ bosluk: 50, sutun }), items, images: new Map(items.map((_, i) => [`p${i}`, gorsel(0)])) })) }).promise, sira: number[] = []; let dagilim: number[] = [];
      for (let s = 1; s <= d.numPages; s++) { const l = (await (await d.getPage(s)).getTextContent()).items.flatMap((x) => ("str" in x && /^\d+\.$/.test(x.str.trim()) ? [{ no: parseInt(x.str), x: Math.round(x.transform[4]), y: x.transform[5] }] : [])), xs = [...new Set(l.map((q) => q.x))].sort((a, b) => a - b); dagilim = xs.map((x) => l.filter((q) => q.x === x).length); for (const x of xs) sira.push(...l.filter((q) => q.x === x).sort((a, b) => b.y - a.y).map((q) => q.no)); }
      expect(sira).toEqual(items.map((_, i) => i + 1)); if (beklenen) expect(dagilim).toEqual([...beklenen]); else { expect(d.numPages).toBeGreaterThan(1); expect(dagilim).toHaveLength(2); expect(dagilim[0] - dagilim[1]).toBeGreaterThanOrEqual(0); expect(dagilim[0] - dagilim[1]).toBeLessThanOrEqual(1); } await d.loadingTask.destroy(); }
  }, 60000);
  it("özel boşluk 1 ile 200 mm arasında tam sayıdır", () => { for (const x of [1, 27, 200]) expect(examSettings.parse({ bosluk: x }).bosluk).toBe(x); for (const x of [0, -5, 201, 12.5]) expect(examSettings.safeParse({ bosluk: x }).success).toBe(false); });
  it("eski sınavlar kendi aralığını korur", async () => { const b = await bosluklar(await renderExam({ ...taban, settings: ayar({ aralik: 60 }), items: [kirpim(0), kirpim(1)], images: new Map([["p0", gorsel(0)], ["p1", gorsel(0)]]) }), 5); expect(b[0]).toBeCloseTo((60 * 25.4) / 72, 0); }, 30000);
});
