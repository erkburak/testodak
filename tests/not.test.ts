import fs from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { cikar, type Cikti, type SayfaGirdi } from "@/lib/not/cikar";
import { blokMetni, docSema, SABLONLAR, tasarimSema, yeniId, type Blok } from "@/lib/not/model";
import { notPdf } from "@/lib/not/pdf";
import { sayfaKelimeleri } from "@/lib/not/pdf-oku";
import { openPdf, renderPdfPage } from "@/lib/pdf/render";
const bosluksuz = (s: string) => s.replace(/\s+/g, "");
const metin = async (pdf: Uint8Array) => { const d = await openPdf(pdf), l: string[] = []; for (let i = 1; i <= d.numPages; i++) l.push((await (await d.getPage(i)).getTextContent()).items.map((x) => ("str" in x ? x.str : "")).join(" ")); return l; };
const bas = (bloklar: Blok[], t: Record<string, unknown> = {}, isaret = false) => notPdf({ title: "Işık ve Gölge", subject: "Fen Bilimleri", grade: 7, topic: null, doc: { tasarim: tasarimSema.parse(t), bloklar }, images: new Map(), logo: null, marka: true, isaret });
let c: Cikti;
beforeAll(async () => {
  const { Util } = await import("pdfjs-dist/legacy/build/pdf.mjs"), pdf = await openPdf(fs.readFileSync("tests/ornek/ders-notu-10-sayfa.pdf")), g: SayfaGirdi[] = [];
  for (let no = 1; no <= pdf.numPages; no++) { const r = await renderPdfPage(pdf, no, { ocr: false }), k = await sayfaKelimeleri((await pdf.getPage(no)) as never, Util.transform as never); g.push({ no, width: r.width, height: r.height, words: k.words, ink: r.ink, ocr: false }); }
  c = cikar(g);
}, 60_000);
describe("içe aktarma", () => {
  it("10 sayfanın başlık, tablo, şekil, tanım ve örneklerini ayırır", () => {
    const say = (f: (b: Blok) => boolean) => c.bloklar.filter(f).length;
    expect(c.baslik).toBe("Kuvvet, Enerji ve Madde");
    expect(say((b) => b.t === "baslik" && b.seviye === 1)).toBe(10); expect(say((b) => b.t === "tablo")).toBe(5); expect(say((b) => b.t === "gorsel")).toBe(5); expect(say((b) => b.t === "ornek")).toBe(10); expect(say((b) => b.t === "kutu" && b.tur === "tanim")).toBe(10); expect(say((b) => b.t === "kutu" && b.tur === "ozet")).toBe(1);
  });
  it("tabloyu ve kesri bozmaz", () => {
    for (const t of c.bloklar) if (t.t === "tablo") expect(t.satirlar).toEqual([["Büyüklük", "Sembol", "Birim"], ["Kuvvet", "F", "Newton"], ["Kütle", "m", "Kilogram"], ["Enerji", "E", "Joule"]]);
    for (const o of c.bloklar) if (o.t === "ornek") expect(o.cozum).toContain("$\\frac{20}{4}$");
  });
  it("üst yazıyı sessizce atmaz, öğretmene bildirir", () => { expect(c.atlanan.map((x) => x.metin)).toContain("Fen Bilimleri Ders Notları"); expect(c.bloklar.map(blokMetni).join(" ")).not.toContain("Fen Bilimleri Ders Notları"); });
});
describe("PDF", () => {
  it("10 sayfalık kaynak 5-10 sayfalık föy olur, metin seçilebilir ve eksiksizdir", async () => {
    for (const s of SABLONLAR.filter((x) => x.kod !== "ilkokul")) { const r = await bas(c.bloklar.filter((b) => b.t !== "gorsel"), { sablon: s.kod, font: s.font, punto: s.punto }); expect(r.sayfa, s.kod).toBeGreaterThanOrEqual(5); expect(r.sayfa, s.kod).toBeLessThanOrEqual(10); const m = bosluksuz((await metin(r.pdf)).join("")); for (const k of ["Sürtünmekuvveti", "Kilogram", "ölçülebilen", "Özet", "Işık"]) expect(m.toLocaleLowerCase("tr"), `${s.kod} ${k}`).toContain(k.toLocaleLowerCase("tr")); }
  }, 60_000);
  it("başlık sayfa sonunda tek kalmaz, sığan tablo bölünmez", async () => {
    for (let n = 14; n <= 30; n += 2) { const l: Blok[] = [{ t: "paragraf", id: yeniId(), metin: Array(n).fill("Satır satır uzayan bir anlatım metni burada yer alır.").join("\n") }, { t: "baslik", id: yeniId(), seviye: 1, metin: "BAŞLIKX" }, { t: "tablo", id: yeniId(), baslik: "", satirlar: [["İLKX", "b"], ...Array.from({ length: 8 }, (_, i) => [`s${i}`, "x"]), ["SONX", "y"]], ustSatir: true }]; const s = (await metin((await bas(l)).pdf)).map(bosluksuz), i = s.findIndex((x) => x.includes("BAŞLIKX")); expect(s[i]).toContain("İLKX"); expect(s[i]).toContain("SONX"); }
  }, 60_000);
  it("sayfa sonu yeni sayfa açar, boş sayfa bırakmaz", async () => { const p = (m: string): Blok => ({ t: "paragraf", id: yeniId(), metin: m }), k = (): Blok => ({ t: "sayfa", id: yeniId() }); expect((await bas([p("a"), k(), p("b")])).sayfa).toBe(2); expect((await bas([k(), p("a"), k(), k(), p("b"), k()])).sayfa).toBe(2); });
  it("siyah beyaz baskıda renk kullanmaz", async () => { for (const s of SABLONLAR) { const r = await bas(c.bloklar.filter((b) => b.t !== "gorsel").slice(0, 14), { sablon: s.kod, baski: "siyah" }), d = await openPdf(r.pdf), g = await renderPdfPage(d, 1, { ocr: false }), px = g.canvas.getContext("2d").getImageData(0, 0, g.canvas.width, g.canvas.height).data; let renkli = 0; for (let i = 0; i < px.length; i += 4) if (Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2]) > 12) renkli++; expect(renkli, s.kod).toBe(0); } }, 60_000);
});
it("geçersiz içerik kaydedilmez", () => { expect(docSema.safeParse({ tasarim: {}, bloklar: [{ t: "gorsel", id: "a", path: "https://baska.site/x.png" }] }).success).toBe(false); });
