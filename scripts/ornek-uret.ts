// Ana sayfadaki demo: kendi yazdığımız sınavı üretir, sonra gerçek motorla geri okuyup kırpar.
// npx tsx --conditions=react-server scripts/ornek-uret.ts
import fs from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { renderExam, type PdfItem } from "../src/lib/exam-pdf/render";
import { analyze } from "../src/lib/pdf/pipeline";
import { acilisBasligi, examSettings } from "../src/lib/sinav";
import type { Question } from "../src/lib/soru";
const T = "coktan_secmeli" as const;
const src: [string, string[], string, Partial<Question["extra"]>?][] = [
  ["Bir pastanın $\\frac{3}{8}$'i sabah, $\\frac{1}{4}$'ü öğleden sonra yenmiştir. Geriye pastanın kaçta kaçı kalmıştır?", ["$\\frac{1}{8}$", "$\\frac{3}{8}$", "$\\frac{1}{2}$", "$\\frac{5}{8}$"], "B"],
  ["Tabloda bir kitaplığa eklenen kitap sayıları verilmiştir.\nBuna göre üç ayda eklenen kitapların kaçı romandır?", ["32", "38", "41", "47"], "C", { tablo: [["Ay", "Roman", "Hikâye"], ["Ekim", "12", "9"], ["Kasım", "15", "11"], ["Aralık", "14", "18"]] }],
  ["$2^3 + 3 \\times (10 - 4)$ işleminin sonucu kaçtır?", ["24", "26", "34", "66"], "B"],
  ["Grafikte bir sınıfın topladığı atık pil sayıları gösterilmiştir.\nPil sayısı bir önceki haftaya göre en çok hangi haftada artmıştır?", ["2. hafta", "3. hafta", "4. hafta", "5. hafta"], "C", { grafik: { tur: "sutun", baslik: "Toplanan atık pil", etiketler: ["1. hafta", "2. hafta", "3. hafta", "4. hafta", "5. hafta"], degerler: [10, 14, 12, 24, 27] } }],
  ["Kenar uzunlukları 6 cm ve 9 cm olan dikdörtgenin çevresi kaç santimetredir?", ["15", "24", "30", "54"], "C"],
  ["Aşağıdaki sayılardan hangisi 3'e kalansız bölünür?", ["124", "215", "308", "417"], "D"],
  ["Bir otobüs 3 saatte 240 km yol almıştır. Aynı hızla 5 saatte kaç kilometre yol alır?", ["320", "360", "400", "480"], "C"],
  ["$\\sqrt{49} + \\sqrt{16}$ işleminin sonucu kaçtır?", ["9", "11", "13", "65"], "B"],
];
const items: PdfItem[] = src.map(([body, o, answer, extra], i) => ({ points: 5, optionOrder: "ABCD", answer, q: { id: `ornek-${i}`, type: T, body, options: o.map((b, k) => ({ label: "ABCD"[k] as "A", body: b })), answer, explanation: "", extra: extra ?? {}, images: [], use_image: false } as unknown as Question }));
const base = { title: "Matematik Tekrar Sınavı", grade: 6, subject: "Matematik", duration: 40, items, images: new Map(), brand: false };
const s = examSettings.parse({ ...acilisBasligi(null, "Örnek Ortaokulu", ""), bosluk: 15 });
fs.mkdirSync("public/ornek", { recursive: true });
const pdf = await renderExam({ ...base, settings: s, mode: "sinav" }); fs.writeFileSync("public/ornek/ornek-sinav.pdf", pdf);
if (process.argv.includes("--deneme")) {
  const x: PdfItem[] = [...items, { points: 10, optionOrder: "", answer: "", q: { id: "es", type: "eslestirme", body: "Aşağıdaki birimleri eşleştiriniz.", options: [], answer: "", explanation: "", extra: { eslestirme: [{ sol: "Uzunluk", sag: "metre" }, { sol: "Kütle", sag: "kilogram" }, { sol: "Zaman", sag: "saniye" }] }, images: [], use_image: false } as unknown as Question },
    { points: 5, optionOrder: "", answer: "Doğru", q: { id: "dy", type: "dogru_yanlis", body: "ĞÜŞİÖÇ ğüşıöç: Dünya, Güneş'in çevresinde dolanır. ≤ ≠ √ π ∞ ₺ → 5 °C", options: [], answer: "Doğru", explanation: "Dolanma süresi yaklaşık **365 gün 6 saat**tir: $T \\approx 365{,}25$", extra: {}, images: [], use_image: false } as unknown as Question },
    { points: 5, optionOrder: "", answer: "a", q: { id: "au", type: "acik_uclu", body: "$\\displaystyle\\int_0^1 \\frac{x^2+1}{\\sqrt{x}}\\,dx$ ifadesini ve $\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}$ matrisini açıklayınız.", options: [], answer: "Serbest", explanation: "", extra: {}, images: [], use_image: false } as unknown as Question }];
  const out = { ...base, items: x, booklet: "B", settings: examSettings.parse({ kurum: "Örnek Ortaokulu", ogretmen: "Deneme Öğretmen", filigran: "ÖRNEK", ustBilgi: "2026-2027 Eğitim Yılı", altBilgi: "Başarılar", puanGoster: true, aciklama: "Her soruyu dikkatle okuyunuz." }), brand: true };
  fs.writeFileSync("test-output/deneme.pdf", await renderExam({ ...out, mode: "sinav" })); fs.writeFileSync("test-output/deneme-a5.pdf", await renderExam({ ...out, settings: { ...out.settings, kagit: "A5", yon: "yatay", sutun: 3, font: "Nunito" }, mode: "sinav" })); fs.writeFileSync("test-output/deneme-anahtar.pdf", await renderExam({ ...out, mode: "anahtar" }));
  const im = []; for (const f of ["deneme", "deneme-a5", "deneme-anahtar"]) for (const p of (await analyze(fs.readFileSync(`test-output/${f}.pdf`), "application/pdf", { maxPages: 3, ocr: false })).previews.values()) im.push(await loadImage(p));
  const c = createCanvas(im.reduce((n, i) => n + i.width * 0.75 + 8, 0), 1180), g = c.getContext("2d"); g.fillStyle = "#888"; g.fillRect(0, 0, c.width, c.height); let xx = 0; for (const i of im) { g.drawImage(i, xx, 0, i.width * 0.75, i.height * 0.75); xx += i.width * 0.75 + 8; } fs.writeFileSync("test-output/deneme.png", await c.encode("png"));
}
const a = await analyze(pdf, "application/pdf", { maxPages: 1, ocr: false }), p = a.pages[0]; fs.writeFileSync("public/ornek/sayfa.webp", a.previews.get(1)!);
const out = []; for (const q of a.result.questions) { const c = await a.store.crop(q.regions, q.number), r = q.regions[0]; const f = `soru-${q.number}.png`; fs.writeFileSync(`public/ornek/${f}`, c.png); out.push({ no: q.number, src: `/ornek/${f}`, w: c.w, h: c.h, x: r.x / p.width, y: r.y / p.height, rw: r.w / p.width, rh: r.h / p.height, opts: q.options.length, num: c.num }); }
fs.writeFileSync("src/app/ornek.json", JSON.stringify({ w: p.width, h: p.height, sorular: out }, null, 1)); console.log(out.length, "soru;", out.map((o) => `${o.no}:${o.opts}${o.num ? "n" : "-"}`).join(" "), a.result.warnings);
