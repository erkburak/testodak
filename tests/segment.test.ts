import { describe, expect, it } from "vitest";
import { detectQuestions } from "@/lib/pdf/segment";
import { mcq, page } from "./helpers";

const nums = (r: ReturnType<typeof detectQuestions>) => r.questions.map((q) => q.number);

describe("soru algılama ve kırpma", () => {
  it("tek sütunda soruları ayırır ve beyaz alanı kırpar", () => {
    const r = detectQuestions([page(1, [...mcq(1, 50, 100), ...mcq(2, 50, 300), ...mcq(3, 50, 600)])]);
    expect(nums(r)).toEqual([1, 2, 3]);
    const b = r.questions[1].regions[0];
    expect(b.y).toBeGreaterThan(284); expect(b.y).toBeLessThan(292);
    expect(b.y + b.h).toBeGreaterThan(334); expect(b.y + b.h).toBeLessThan(343);
    expect(b.w).toBeLessThan(230);
    expect(r.questions[0].options.map((o) => o.text)).toEqual(["Bir", "İki", "Üç", "Dört"]);
  });
  it("iki sütunda okuma sırasını korur", () => {
    const r = detectQuestions([page(1, [...mcq(1, 40, 100), ...mcq(2, 40, 400), ...mcq(3, 320, 100), ...mcq(4, 320, 400)], (g) => { g.fillRect(297, 60, 0.7, 740); })]);
    expect(r.columns).toBe(2);
    expect(nums(r)).toEqual([1, 2, 3, 4]);
    expect(r.questions[0].regions[0].x + r.questions[0].regions[0].w).toBeLessThan(297);
  });
  it("üç sütunu destekler", () => {
    const xs = [30, 215, 400], items = xs.flatMap((x, i) => [...mcq(i * 2 + 1, x, 100, "Hangisi doğrudur?"), ...mcq(i * 2 + 2, x, 450, "Hangisi yanlıştır?")]);
    const r = detectQuestions([page(1, items)]);
    expect(r.columns).toBe(3);
    expect(nums(r)).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it("sayfa sonunda bölünen soruyu birleştirir", () => {
    const q2 = mcq(2, 50, 740);
    const r = detectQuestions([page(1, [...mcq(1, 50, 100), q2[0]]), page(2, [...q2.slice(1).map((w) => ({ ...w, y: w.y - 660 })), ...mcq(3, 50, 300)])]);
    expect(nums(r)).toEqual([1, 2, 3]);
    expect(r.questions[1].regions.map((x) => x.page)).toEqual([1, 2]);
    expect(r.questions[1].options).toHaveLength(4);
    expect(r.questions[1].warnings.join()).toContain("sonraki sayfada");
  });
  it("şekli sorunun içinde tutar", () => {
    const m = mcq(1, 50, 100);
    const r = detectQuestions([page(1, [m[0], ...m.slice(1).map((w) => ({ ...w, y: w.y + 200 })), ...mcq(2, 50, 500)], (g) => { g.strokeRect(80, 130, 300, 150); })]);
    const b = r.questions[0].regions[0];
    expect(b.x + b.w).toBeGreaterThanOrEqual(380);
    expect(b.y + b.h).toBeGreaterThan(330);
  });
  it("soru içindeki numaralı maddeleri yeni soru saymaz", () => {
    const q = mcq(2, 50, 300);
    const r = detectQuestions([page(1, [...mcq(1, 50, 100), { t: "2. Aşağıda bilgiler verilmiştir.", x: 50, y: 230 }, { t: "1. Birinci bilgi", x: 75, y: 250 }, { t: "2. İkinci bilgi", x: 75, y: 266 }, { t: "3. Üçüncü bilgi", x: 75, y: 282 }, ...q.slice(1), ...mcq(3, 50, 500)])]);
    expect(nums(r)).toEqual([1, 2, 3]);
  });
  it("ortak metni ilgili sorulara bağlar", () => {
    const r = detectQuestions([page(1, [...mcq(1, 50, 100), { t: "2 - 3. soruları aşağıdaki metne göre cevaplayınız.", x: 50, y: 220 }, { t: "Uzun bir okuma metni burada yer alır.", x: 50, y: 240 }, ...mcq(2, 50, 300), ...mcq(3, 50, 500)])]);
    expect(nums(r)).toEqual([1, 2, 3]);
    expect(r.questions.map((q) => q.sharedRegions.length)).toEqual([0, 1, 1]);
    expect(r.questions[0].regions[0].y + r.questions[0].regions[0].h).toBeLessThan(212);
  });
  it("cevap anahtarını eşler", () => {
    const key = [1, 2, 3, 4, 5, 6].map((n, i) => ({ t: `${n}. ${"ABCDAB"[i]}`, x: 60, y: 120 + i * 16 }));
    const qs = [1, 2, 3, 4, 5, 6].flatMap((n) => mcq(n, 50, 60 + n * 100));
    const r = detectQuestions([page(1, qs), page(2, [{ t: "CEVAP ANAHTARI", x: 200, y: 80 }, ...key])]);
    expect(r.questions.map((q) => q.answer).join("")).toBe("ABCDAB");
  });
  it("atlanan numarayı ve eksik şıkkı düşük güvenle işaretler", () => {
    const r = detectQuestions([page(1, [...mcq(1, 50, 100), ...mcq(2, 50, 200), ...mcq(3, 50, 300), ...mcq(5, 50, 500)])]);
    expect(r.warnings.join()).toContain("4 numaralı soru algılanamadı");
    expect(r.questions[2].cropConfidence).toBeLessThanOrEqual(0.5);
  });
  it("soru yoksa uydurmaz", () => {
    expect(detectQuestions([page(1, [{ t: "2. DÖNEM KONU DAĞILIMI", x: 50, y: 100 }])]).questions).toEqual([]);
  });
});
