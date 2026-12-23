import { beforeAll, describe, expect, it } from "vitest";
import { decodeCode, encodeCode, formLayout, PAGE, type FormSpec } from "@/lib/optik/form";
import { decide, readForm, type Gray } from "@/lib/optik/oku";
import { blankSheet, fillIn, photo } from "./optik-kit";
const f: FormSpec = { kod: 1234567, digits: 5, booklets: ["A", "B"], rows: [...Array.from({ length: 27 }, () => ({ k: "harf" as const, n: 4 })), { k: "dy", n: 2 }, { k: "yok", n: 0 }, { k: "harf", n: 5 }] };
let blank: Gray; beforeAll(async () => { blank = await blankSheet(f); });
const base = { no0: [{ i: 1 }], no1: [{ i: 0 }], no2: [{ i: 7 }], kitapcik: [{ i: 1 }] }, read = (m: Parameters<typeof fillIn>[2], o = {}) => readForm(photo(fillIn(blank, f, { ...base, ...m }), { angle: 3, tilt: 0.03, light: 0.3, noise: 8, blur: 1, w: 1000, ...o }), f).reading;
const err = (g: Gray, s = f) => { try { readForm(g, s); return "okundu"; } catch (e) { return (e as { code: string }).code; } };
it("kod: tek bit bozulsa bile yanlış form kabul edilmez", () => { const b = encodeCode(1234567); expect(decodeCode(b)).toBe(1234567); for (let i = 0; i < 40; i++) expect(decodeCode(b.map((x, k) => (k === i ? !x : x)))).toBeNull(); });
it("en büyük form sayfaya sığar, kabarcıklar çakışmaz", () => { const L = formLayout({ kod: 1, digits: 10, booklets: ["A", "B", "C", "D"], rows: Array.from({ length: 100 }, () => ({ k: "harf", n: 5 })) }), b = L.groups.flatMap((g) => g.bubbles); for (const q of b) expect(q.x > 12 && q.x < PAGE.w - 12 && q.y > 45 && q.y < 279).toBe(true); for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (Math.hypot(b[i].x - b[j].x, b[i].y - b[j].y) < 5) throw new Error("çakışma"); expect([...new Set(L.blocks.flat())]).toHaveLength(L.groups.length); });
describe("okuma", () => {
  it("numara, kitapçık, D/Y, beş şık ve boşlar", () => { const r = read({ s0: [{ i: 2 }], s26: [{ i: 0 }], s27: [{ i: 1 }], s29: [{ i: 4 }] }); expect([r.number, r.booklet, r.answers[0], r.answers[1], r.answers[26], r.answers[27], r.answers[28], r.answers[29]]).toEqual(["107", "B", "C", "", "A", "Y", "", "E"]); expect(r.confidence).toBeGreaterThan(0.85); });
  it("ters ve yan çekilen kâğıt", () => { for (const turn of [1, 2, 3]) expect(read({ s4: [{ i: 3 }] }, { turn }).answers[4]).toBe("D"); });
  it("çift işaret cevap sayılmaz", () => { const r = read({ s3: [{ i: 0 }, { i: 2 }] }); expect(r.answers[3]).toBe("*"); expect(r.conf[3]).toBeLessThan(0.5); });
  it("silik işaret ve silgi izi belirsizdir", () => { const r = read({ s5: [{ i: 1, tone: 185 }], s6: [{ i: 0 }, { i: 3, tone: 175 }], s7: [{ i: 2, size: 1.1, tone: 60 }] }); expect(r.answers.slice(5, 8)).toEqual(["?", "?", "?"]); });
  it("numarada atlanan basamak belirsiz", () => { expect(readForm(photo(fillIn(blank, f, { no0: [{ i: 1 }], no2: [{ i: 7 }] }), {}), f).reading).toMatchObject({ number: "1?7", booklet: "" }); });
  it("boş kâğıtta hayalî işaret yok", () => { const r = readForm(photo(blank, { noise: 20, light: 0.5, blur: 1 }), f).reading; expect(r.number + r.booklet + r.answers.join("")).toBe(""); });
});
describe("ret", () => {
  it("başka form, köşesi kapalı kâğıt, kâğıtsız görüntü", () => {
    expect(err(photo(blank, {}), { ...f, kod: 7654321 })).toBe("baska"); const d = Uint8Array.from(blank.d); for (let y = 0; y < 240; y++) for (let x = 0; x < 240; x++) d[y * blank.w + x] = 150; expect(err(photo({ ...blank, d }, {}))).toMatch(/kose|kod/);
    expect(err({ w: 900, h: 1200, d: new Uint8Array(900 * 1200).fill(200) })).toBe("kose");
  });
});
it("karar eşikleri", () => { expect([[0.9, 0, 0], [0.05, 0.1], [0.6, 0.5], [0.3, 0], [0.6, 0.3]].map((x) => decide(x).s)).toEqual(["tamam", "bos", "cift", "belirsiz", "belirsiz"]); });
