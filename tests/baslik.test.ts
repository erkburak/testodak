import { describe, expect, it } from "vitest";
import { alanlar, examSettings, satirlar, satirMetni, yeniBaslik } from "../src/lib/sinav";
describe("kâğıt başlığı", () => {
  const k = { title: "1. Yazılı", grade: 8, subject: "Matematik", duration: 40 };
  it("eski sınavların başlığı ve kutuları korunur", () => { const s = examSettings.parse({}); expect(s.baslik).toBeNull(); expect(satirlar(s).length).toBeGreaterThan(0); expect(alanlar(s).length).toBeGreaterThan(0); });
  it("bağlı satırlar sınav bilgisini, serbest satır kendi yazısını basar", () => {
    const s = examSettings.parse({ kurum: "Deneme Okulu", ogretmen: "Deneme Öğretmen", baslik: [...yeniBaslik(), { id: "x", tur: "serbest", metin: "2026-2027", boy: 10, kalin: false, hiza: "sag" }] });
    const t = satirlar(s).map((x) => satirMetni(x, s, k as never)).join("\n");
    for (const v of ["Deneme Okulu", "1. Yazılı", "Deneme Öğretmen", "2026-2027", "40"]) expect(t).toContain(v);
  });
  it("sınır dışı yazı boyutunu reddeder", () => { expect(examSettings.safeParse({ baslik: [{ id: "x", tur: "serbest", metin: "a", boy: 90, kalin: false, hiza: "sol" }] }).success).toBe(false); });
});
