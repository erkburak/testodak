import { describe, expect, it } from "vitest";
import { canShuffleOptions, makeBooklet, type BookletItem } from "@/lib/booklet";
const item = (i: number, o: Partial<BookletItem> = {}): BookletItem => ({ id: `s${i}`, type: "coktan_secmeli", answer: "ABCD"[i % 4], options: [..."ABCD"].map((l) => ({ label: l, body: `${i}-${l}` })), use_image: false, fixed: false, group_key: null, ...o });
const both = { questions: true, options: true };
describe("kitapçık karıştırma", () => {
  const items = Array.from({ length: 24 }, (_, i) => item(i, { fixed: [0, 11, 23].includes(i), group_key: i >= 5 && i <= 7 ? "g1" : i >= 15 && i <= 16 ? "g2" : null }));
  it("cevap anahtarı her zaman aynı şık metnini gösterir", () => {
    for (let seed = 1; seed <= 300; seed++) { const b = makeBooklet(items, seed, both); expect(new Set(b.map((x) => x.question_id)).size).toBe(24);
      for (const r of b) { const q = items.find((x) => x.id === r.question_id)!; expect([...r.option_order].sort().join("")).toBe("ABCD"); expect(r.option_order["ABCD".indexOf(r.answer)]).toBe(q.answer); } }
  });
  it("sabit sorular yerinde, gruplar bir arada ve sıralı kalır", () => {
    let moved = 0;
    for (let seed = 1; seed <= 300; seed++) { const o = makeBooklet(items, seed, both).map((r) => r.question_id); for (const k of [0, 11, 23]) expect(o[k]).toBe(`s${k}`);
      const g = o.indexOf("s5"); expect(o.slice(g, g + 3)).toEqual(["s5", "s6", "s7"]); expect(o[o.indexOf("s15") + 1]).toBe("s16"); if (o[1] !== "s1") moved++; }
    expect(moved).toBeGreaterThan(200);
  });
  it("aynı tohum aynı kitapçığı üretir", () => expect(makeBooklet(items, 9, both)).toEqual(makeBooklet(items, 9, both)));
  it("görselli ve 'hepsi' içeren soruların şıkları karışmaz", () => {
    expect(canShuffleOptions(item(1, { use_image: true }))).toBe(false); expect(canShuffleOptions(item(1, { options: [{ label: "A", body: "x" }, { label: "B", body: "Hepsi" }] }))).toBe(false); expect(canShuffleOptions(item(1, { options: [{ label: "A", body: "x" }, { label: "B", body: "I ve II" }] }))).toBe(true);
  });
});
