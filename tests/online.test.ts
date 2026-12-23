import { describe, expect, it } from "vitest";
import { deadline, gradeAll, gradeAnswer, phase, studentView, validAnswer, type OnlineQ } from "@/lib/online-tip";
const q = (p: Partial<OnlineQ>): OnlineQ => ({ id: crypto.randomUUID(), type: "coktan_secmeli", body: "Soru", options: [], answer: "", explanation: "GIZLI-COZUM", extra: {}, use_image: false, images: [], points: 10, fixed: false, group_key: null, topic: "GIZLI-KONU", objective: null, ...p });
const mc = q({ options: ["A", "B", "C", "D"].map((label) => ({ label, body: "şık " + label })), answer: "C" });
const match = q({ type: "eslestirme", extra: { eslestirme: [{ sol: "1", sag: "z" }, { sol: "2", sag: "a" }, { sol: "3", sag: "m" }] } });
describe("puanlama", () => {
  it("test ve doğru/yanlış", () => { expect(gradeAnswer(mc, "C")).toBe(10); expect(gradeAnswer(mc, "A")).toBe(0); expect(gradeAnswer(q({ type: "dogru_yanlis", answer: "Doğru" }), "Doğru")).toBe(10); });
  it("kısa cevapta Türkçe büyük/küçük harf ve boşluk fark etmez", () => { const k = q({ type: "kisa_cevap", answer: "Iğdır  ili" }); expect(gradeAnswer(k, " ığdır ili. ")).toBe(10); expect(gradeAnswer(q({ type: "kisa_cevap", answer: "$12$" }), "12")).toBe(10); });
  it("birebir uymayan yazılı cevap yanlış sayılmaz, öğretmene kalır", () => { expect(gradeAnswer(q({ type: "kisa_cevap", answer: "0,5" }), "1/2")).toBeNull(); expect(gradeAnswer(q({ type: "acik_uclu", answer: "x" }), "x")).toBeNull(); expect(gradeAnswer(q({ type: "kisa_cevap", answer: "" }), "bir şey")).toBeNull(); });
  it("eşleştirmede doğru satır kadar puan", () => { expect(gradeAnswer(match, JSON.stringify(["z", "a", "m"]))).toBe(10); expect(gradeAnswer(match, JSON.stringify(["z", "m", null]))).toBe(3.33); expect(gradeAnswer(match, "bozuk")).toBe(0); });
  it("toplam: doğru, yanlış, boş, kısmi, bekleyen ve elle puan", () => {
    const a = q({ type: "acik_uclu" }), b = q({ type: "acik_uclu" }), l = [mc, { ...mc, id: "m2" }, { ...mc, id: "m3" }, match, a, b], r = gradeAll(l, new Map([[mc.id, "C"], ["m2", "A"], [match.id, JSON.stringify(["z", null, null])], [a.id, "yazı"]].map(([k, v]) => [k, { answer: v, score: null, manual: false }] as const).concat([[b.id, { answer: "yazı", score: 7.5, manual: true }]] as never)));
    expect(r.result).toEqual({ score: 20.83, max: 60, correct: 1, wrong: 1, blank: 1, partial: 2, pending: 1 });
  });
});
describe("öğrenciye giden soru", () => {
  it("cevap, çözüm, konu ve doğru eşleşme sırası sızmaz", () => {
    const l = [mc, match, q({ type: "kisa_cevap", answer: "GIZLI-CEVAP" }), q({ use_image: true, body: "GIZLI-OCR", answer: "E" })], v = studentView(l, 7, { questions: true, options: true, grade: 6 }), s = JSON.stringify(v);
    expect(s).not.toMatch(/GIZLI|"answer"|eslestirme":|explanation/); expect(v.find((x) => x.id === match.id)!.sag).toEqual(["a", "m", "z"]);
  });
  it("karışan şık kendi harfini taşır; sıra tohumla sabittir", () => { for (let s = 1; s < 60; s++) { const [v] = studentView([mc], s, { questions: true, options: true, grade: 6 }); expect(v.options.find((o) => o.v === "C")!.body).toBe("şık C"); expect(v.options).toHaveLength(4); } expect(studentView([mc], 5, { questions: true, options: true, grade: 6 })).toEqual(studentView([mc], 5, { questions: true, options: true, grade: 6 })); });
  it("görsel testte sınıfa göre harf sayısı, geçersiz cevap reddi", () => { const g = q({ use_image: true, answer: "B" }); expect(studentView([g], 1, { questions: false, options: false, grade: 6 })[0].options).toHaveLength(4); expect(studentView([g], 1, { questions: false, options: false, grade: 11 })[0].options).toHaveLength(5); expect(validAnswer(g, "E", 6)).toBe(false); });
});
it("süre: öğrenci süresi ile bitişten erken olan", () => {
  const t = Date.UTC(2026, 0, 1, 9), o = { status: "yayinda", starts_at: new Date(t), ends_at: new Date(t + 60 * 60000), duration_min: 40 };
  expect(deadline(o, new Date(t))).toBe(t + 40 * 60000); expect(deadline(o, new Date(t + 30 * 60000))).toBe(t + 60 * 60000); expect(deadline({ ...o, ends_at: null, duration_min: null }, new Date(t))).toBeNull();
  expect([t - 1, t, t + 3600000].map((n) => phase(o, n))).toEqual(["bekliyor", "acik", "kapali"]); expect(phase({ ...o, status: "kapali" }, t + 1)).toBe("kapali");
});
