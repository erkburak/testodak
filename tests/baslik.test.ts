import { describe, expect, it } from "vitest";
import { acilisBasligi, alanlar, examSettings, resmiMetin, resmiYaz, satirlar, satirMetni, yeniBaslik, yeniResmi } from "../src/lib/sinav";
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
  const b0 = () => { const b = acilisBasligi(null, "Atatürk Ortaokulu", "Ö", new Date("2026-12-25")); return { kurum: b.kurum, resmi: b.resmi! }; }, bas = (s: ReturnType<typeof b0>, k1 = k, ne = "\n", yer = "1.\u00a0DÖNEM") => { const m = resmiMetin(s, k1), i = m.indexOf(yer); return resmiYaz(s, k1, m.slice(0, i) + ne + m.slice(i), i + ne.length); };
  it("Enter başlığı böler, bilgiler değişince satır yeri korunur", () => {
    const s = b0(), r = bas(s); expect(r.p.metin).toBeUndefined(); const y = { ...s, resmi: { ...s.resmi, ...r.p } }, m = resmiMetin(y, k); expect(m.split("\n")).toHaveLength(2); expect(m.split("\n")[1]).toMatch(/^1\.\u00a0DÖNEM/); expect(m.slice(0, r.imlec)).toMatch(/DERSİ\n$/);
    expect(resmiMetin({ ...y, kurum: "Çok Uzun Adlı Cumhuriyet Ortaokulu" }, { ...k, subject: "Fen Bilimleri" }).split("\n")[1]).toBe(m.split("\n")[1]);
    const sil = resmiYaz(y, k, m.replace("\n", ""), m.indexOf("\n")); expect(sil.p).toEqual({ kir: [] });
    const son = resmiYaz(s, k, resmiMetin(s, k) + "\n", resmiMetin(s, k).length + 1); expect(resmiMetin({ ...s, resmi: { ...s.resmi, ...son.p } }, k).endsWith("SORULARI\n")).toBe(true);
  });
  it("sözcük değişince metin elle yazılmış sayılır ve satırları korur", () => { const s = b0(), r = bas(s, k, "\nORTAK "); expect(r.p.metin).toContain("\nORTAK "); const y = { ...s, resmi: { ...s.resmi, ...r.p } }, m = resmiMetin(y, k), i = m.indexOf("\n"); expect(resmiYaz(y, k, m.slice(0, i) + m.slice(i + 1), i).p.metin).toMatch(/DERSİ +ORTAK/); expect(resmiYaz(s, k, resmiMetin(s, k) + " ", 0).p.metin).toMatch(/ $/); });
  it("çok sayıda alan ve satır kabul edilir", () => { expect(examSettings.safeParse({ alanlar: Array.from({ length: 60 }, (_, i) => ({ ad: `Alan ${i}`, en: 1 })), baslik: Array.from({ length: 40 }, (_, i) => ({ id: String(i), tur: "serbest", metin: "a", boy: 10, kalin: false, hiza: "sol" })) }).success).toBe(true); });
  it("kaydedilen başlıkta yıl ve dönem güncellenir, eski biçim yerine resmî biçim gelir", () => {
    const eski = acilisBasligi({ baslikStil: "kutu", kurum: "X Okulu" }, "", "Ö"); expect([eski.baslikStil, eski.kurum]).toEqual(["resmi", "X Okulu"]);
    const y = acilisBasligi({ baslikStil: "resmi", resmi: { ...yeniResmi(new Date("2026-10-01")), metin: "2026-2027 YILI DENEMESİ" } }, "", "Ö", new Date("2028-03-01")); expect(y.resmi).toMatchObject({ yil: "2027 - 2028", donem: 2, metin: "2027 - 2028 YILI DENEMESİ" });
  });
});
