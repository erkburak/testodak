import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { build, className, studentKeys, type RItem, type RRow } from "@/lib/rapor/hesap";
import { xlsx } from "@/lib/rapor/xlsx";
const item = (id: string, p: Partial<RItem> = {}): RItem => ({ id, label: id, topic: "Kesirler", objective: null, points: 10, answer: "A", options: ["A", "B", "C", "D"], ...p });
const row = (id: string, p: Partial<RRow> = {}): RRow => ({ id, src: "online", source: "s", title: "Sınav", name: id, no: null, cls: "6-A", score: 0, max: 20, correct: 0, wrong: 0, blank: 0, partial: 0, pending: 0, at: "2026-12-01T10:00:00.000Z", per: {}, ...p });
describe("öğrenci eşleştirme", () => {
  it("sınıf yazımları birleşir", () => { for (const c of ["6a", "6 / A", "6-A", " 6 a "]) expect(className(c)).toBe("6-A"); expect(className("Hazırlık")).toBe("HAZIRLIK"); expect(className(" ")).toBeNull(); });
  it("aynı numara birleşir, baştaki sıfır ve eksik ad fark etmez", () => { const k = studentKeys([row("1", { no: "0042", name: "İrem Işık" }), row("2", { no: "42", name: null }), row("3", { no: "42", name: "irem  ışık" })]); expect(new Set(k.values()).size).toBe(1); });
  it("aynı numaraya farklı ad yazılmışsa birleştirilmez", () => { const k = studentKeys([row("1", { no: "42", name: "Ada" }), row("2", { no: "42", name: "Can" })]); expect(k.get("1")).not.toBe(k.get("2")); });
  it("numarasız öğrenci ad ve sınıfla eşleşir; kimliksiz kâğıtlar ayrı kalır", () => { const k = studentKeys([row("1", { name: "Ada", cls: "6a" }), row("2", { name: "ADA", cls: "6-A" }), row("3", { name: "Ada", cls: "6-B" }), row("4", { name: null }), row("5", { name: null })]); expect(k.get("1")).toBe(k.get("2")); expect(k.get("1")).not.toBe(k.get("3")); expect(k.get("4")).not.toBe(k.get("5")); });
});
describe("rapor hesabı", () => {
  const items = [item("q1"), item("q2", { topic: "Oran", points: 30, objective: "M.6.1" })];
  const rows = [row("a", { score: 40, max: 40, per: { q1: { r: 1, a: "A", blank: false }, q2: { r: 1, a: "A", blank: false } } }), row("b", { score: 10, max: 40, cls: "6b", per: { q1: { r: 1, a: "A", blank: false }, q2: { r: 0, a: "", blank: true } } }), row("c", { score: 0, max: 40, pending: 1, per: { q1: { r: 0, a: "B", blank: false }, q2: { r: null, a: "", blank: false } } })];
  const r = build(rows, items);
  it("ortalama, ortanca ve sıra; puanlanmamış sonuç katılmaz", () => { expect([r.avg, r.median, r.best, r.worst, r.graded, r.waiting]).toEqual([62.5, 62.5, 100, 25, 2, 1]); expect(r.rows.map((x) => [x.id, x.rank])).toEqual([["a", 1], ["b", 2], ["c", null]]); });
  it("soru: dağılım, boş ve bekleyen", () => { const [q1, q2] = r.items; expect(q1.dist).toEqual({ A: 2, B: 1 }); expect(q1.pct).toBe(66.7); expect([q2.pct, q2.blank, q2.pending, q2.of]).toEqual([50, 1, 1, 2]); });
  it("konu puan ağırlıklıdır, en zordan başlar", () => { expect(r.topics).toEqual([{ name: "Oran", pct: 50, items: 1 }, { name: "Kesirler", pct: 66.7, items: 1 }]); expect(r.objectives).toEqual([{ name: "M.6.1", pct: 50, items: 1 }]); });
  it("sınıf süzgeci ve dağılım", () => { expect(r.classes.map((c) => c.name)).toEqual(["6-A", "6-B"]); expect(build(rows, items, "6-B").rows.map((x) => x.id)).toEqual(["b"]); expect(r.bins.map((b) => b.n)).toEqual([1, 0, 0, 0, 1]); });
  it("aralık sınırları hiçbir öğrenciyi düşürmez", () => { const l = Array.from({ length: 1001 }, (_, i) => row(`x${i}`, { score: i / 10, max: 100 })), b = build(l, []); expect(b.bins.reduce((s, x) => s + x.n, 0)).toBe(1001); });
  it("sonuç yokken çökmez", () => { const e = build([], items); expect(e.avg).toBeNull(); expect(e.items[0].pct).toBeNull(); });
});
it("Excel: metin formül olmaz, sayı sayı kalır, özel karakter bozmaz", async () => {
  const z = await JSZip.loadAsync(await xlsx([{ name: "A/B: [x]", head: ["Ad", "Puan", "Yüzde"], rows: [["=1+1 <&\u0001 ğüşİ", 12.5, { p: 50 }], [null, 0, { p: null }]] }])), s = await z.file("xl/worksheets/sheet1.xml")!.async("string");
  expect(s).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1 &lt;&amp; ğüşİ</t>'); expect(s).not.toContain("<f>"); expect(s).toContain('<c r="B2"><v>12.5</v></c><c r="C2" s="2"><v>0.5</v></c>'); expect(await z.file("xl/workbook.xml")!.async("string")).toContain('name="A B   x "');
});
