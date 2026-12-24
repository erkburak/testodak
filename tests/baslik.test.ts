import { describe, expect, it } from "vitest";
import { acilisBasligi, alanlar, examSettings, resmiMetin, satirlar, satirMetni, yeniBaslik, yeniResmi } from "../src/lib/sinav";
describe("kâğıt başlığı", () => {
  const k = { title: "1. Yazılı", grade: 8, subject: "Matematik", duration: 40 };
  it("eski sınavların başlığı ve kutuları korunur", () => { const s = examSettings.parse({}); expect(s.baslik).toBeNull(); expect(satirlar(s).length).toBeGreaterThan(0); expect(alanlar(s).length).toBeGreaterThan(0); });
  it("bağlı satırlar sınav bilgisini, serbest satır kendi yazısını basar", () => {
    const s = examSettings.parse({ kurum: "Deneme Okulu", ogretmen: "Deneme Öğretmen", baslik: [...yeniBaslik(), { id: "x", tur: "serbest", metin: "2026-2027", boy: 10, kalin: false, hiza: "sag" }] });
    const t = satirlar(s).map((x) => satirMetni(x, s, k as never)).join("\n");
    for (const v of ["Deneme Okulu", "1. Yazılı", "Deneme Öğretmen", "2026-2027", "40"]) expect(t).toContain(v);
  });
  it("sınır dışı yazı boyutunu reddeder", () => { expect(examSettings.safeParse({ baslik: [{ id: "x", tur: "serbest", metin: "a", boy: 90, kalin: false, hiza: "sol" }] }).success).toBe(false); });
  it("yeni kâğıt resmî başlıkla açılır", () => {
    const b = acilisBasligi(null, "Atatürk Ortaokulu", "Ö", new Date("2026-12-25")); expect(b.baslikStil).toBe("resmi"); expect(alanlar(b).map((x) => x.ad)).toEqual(["AD-SOYAD", "PUAN", "NUMARA"]);
    expect(resmiMetin({ ...b, resmi: { ...b.resmi!, sinif: "8/A" } }, k).replaceAll("\u00a0", " ")).toBe("2026 - 2027 EĞİTİM - ÖĞRETİM YILI ATATÜRK ORTAOKULU 8/A SINIFI MATEMATİK DERSİ 1. DÖNEM 1. ÇOKTAN SEÇMELİ TEST SINAVI SORULARI");
  });
  it("kaydedilen başlıkta yıl ve dönem güncellenir, eski biçim yerine resmî biçim gelir", () => {
    const eski = acilisBasligi({ baslikStil: "kutu", kurum: "X Okulu" }, "", "Ö"); expect([eski.baslikStil, eski.kurum]).toEqual(["resmi", "X Okulu"]);
    const y = acilisBasligi({ baslikStil: "resmi", resmi: { ...yeniResmi(new Date("2026-10-01")), metin: "2026-2027 YILI DENEMESİ" } }, "", "Ö", new Date("2028-03-01")); expect(y.resmi).toMatchObject({ yil: "2027 - 2028", donem: 2, metin: "2027 - 2028 YILI DENEMESİ" });
  });
});
