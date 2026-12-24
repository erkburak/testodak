import { z } from "zod";
/** Ders notunun belge modeli. İçe aktarma, düzenleyici ve PDF motoru yalnızca bu yapıyla konuşur. */
export const SABLONLAR = [
  { kod: "modern", ad: "Modern Akademik", aciklama: "Kurumsal, temiz ve sakin", renk: "#1f5f8b", font: "Poppins", punto: 10.5 },
  { kod: "renkli", ad: "Renkli Öğrenme", aciklama: "Ortaokul için canlı ve hareketli", renk: "#e4572e", font: "Nunito", punto: 10.5 },
  { kod: "minimal", ad: "Minimal Notlar", aciklama: "Sade, en az mürekkep", renk: "#333333", font: "NotoSans", punto: 10 },
  { kod: "premium", ad: "Premium Föy", aciklama: "Yayınevi föyü görünümü", renk: "#14304f", font: "Lora", punto: 10.5 },
  { kod: "matfen", ad: "Matematik ve Fen", aciklama: "Formül, tablo ve örnek çözüm odaklı", renk: "#0b7285", font: "NotoSans", punto: 10.5 },
  { kod: "ilkokul", ad: "İlkokul", aciklama: "Büyük yazı, eğlenceli çizimler", renk: "#2f9e44", font: "Andika", punto: 14 },
] as const;
export type SablonKod = (typeof SABLONLAR)[number]["kod"];
export const FONTLAR = [["Poppins", "Poppins"], ["Nunito", "Nunito"], ["NotoSans", "Noto Sans"], ["NotoSerif", "Noto Serif"], ["Lora", "Lora"], ["Andika", "Andika"], ["Baloo2", "Baloo"]] as const;
export type FontKod = (typeof FONTLAR)[number][0];
export const BASKILAR = [["renkli", "Renkli", "Bütün renk ve zeminler"], ["ekonomik", "Ekonomik", "Dolu zeminler kaldırılır, mürekkep azalır"], ["siyah", "Siyah beyaz", "Gri tonlarda, fotokopiye uygun"]] as const;
export type Baski = (typeof BASKILAR)[number][0];
export const RENKLER = ["#1f5f8b", "#0b7285", "#2f9e44", "#0e6655", "#e4572e", "#c2255c", "#7048e8", "#b7791f", "#14304f", "#333333"];
export const KUTULAR = { bilgi: "Önemli bilgi", tanim: "Tanım", uyari: "Dikkat", ozet: "Özet" } as const;
export type KutuTur = keyof typeof KUTULAR;
/** Sayfadan kırpılan parçanın içine konabileceği çerçeveler */
export const CERCEVELER = { ornek: "Örnek soru", ...KUTULAR } as const;
export type CerceveTur = keyof typeof CERCEVELER;
const metin = z.string().max(20000), id = z.string().min(1).max(40), kisa = z.string().max(300);
const kaynak = z.object({ sayfa: z.number().int(), x: z.number(), y: z.number(), w: z.number(), h: z.number() });
/** kontrol: içe aktarırken emin olunamayan yer; öğretmen onaylayınca silinir. kaynak: özgün sayfadaki yeri. */
const ortak = { id, kontrol: z.string().max(400).optional(), kaynak: kaynak.optional() };
export const blokSema = z.discriminatedUnion("t", [
  z.object({ ...ortak, t: z.literal("baslik"), seviye: z.union([z.literal(1), z.literal(2)]), metin }),
  z.object({ ...ortak, t: z.literal("paragraf"), metin }),
  z.object({ ...ortak, t: z.literal("liste"), sirali: z.boolean(), maddeler: z.array(metin).min(1).max(200) }),
  z.object({ ...ortak, t: z.literal("kutu"), tur: z.enum(["bilgi", "tanim", "uyari", "ozet"]), baslik: kisa, metin }),
  z.object({ ...ortak, t: z.literal("ornek"), baslik: kisa, soru: metin, cozum: metin }),
  z.object({ ...ortak, t: z.literal("formul"), tex: z.string().max(3000), aciklama: kisa }),
  z.object({ ...ortak, t: z.literal("tablo"), baslik: kisa, ustSatir: z.boolean(), satirlar: z.array(z.array(z.string().max(4000)).min(1).max(12)).min(1).max(120) }),
  z.object({ ...ortak, t: z.literal("gorsel"), path: z.string().max(200), w: z.number().positive().max(30000), h: z.number().positive().max(30000), en: z.number().min(10).max(100), hiza: z.enum(["sol", "orta", "sag"]), aciklama: kisa, /** Görselin üstündeki yazının okunabilen hâli */ metin: metin.optional(),
    /** Şablonun çerçevesi ve başlığı */ kutu: z.enum(["ornek", "bilgi", "tanim", "uyari", "ozet"]).optional(), baslik: kisa.optional(), /** Satır aralarındaki kesme yerleri (0–1); uzun anlatım sayfa sonunda buradan bölünür. */ kesim: z.array(z.number().gt(0).lt(1)).max(300).optional(), /** Altına bırakılan çözüm boşluğu (mm) */ bosluk: z.number().min(0).max(150).optional() }),
  z.object({ ...ortak, t: z.literal("sayfa") }),
]);
export type Blok = z.infer<typeof blokSema>;
export type BlokTur = Blok["t"];
export type Kaynak = z.infer<typeof kaynak>;
export const tasarimSema = z.object({
  sablon: z.enum(SABLONLAR.map((s) => s.kod) as [SablonKod, ...SablonKod[]]).default("modern"), renk: z.string().regex(/^#[0-9a-f]{6}$/i).default("#1f5f8b"), font: z.enum(FONTLAR.map((f) => f[0]) as [FontKod, ...FontKod[]]).default("Poppins"), punto: z.number().min(8).max(20).default(10.5),
  baski: z.enum(["renkli", "ekonomik", "siyah"]).default("renkli"), ogretmen: z.string().max(120).default(""), kurum: z.string().max(160).default(""), ustBilgi: z.string().max(160).default(""), altBilgi: z.string().max(160).default(""), sayfaNo: z.boolean().default(true), adAlani: z.boolean().default(true), logo: z.boolean().default(false), filigran: z.string().max(60).default(""),
});
export type Tasarim = z.infer<typeof tasarimSema>;
export const docSema = z.object({ tasarim: tasarimSema, bloklar: z.array(blokSema).max(1500, "Bir ders notunda en fazla 1500 bölüm olabilir.") });
export type NotDoc = z.infer<typeof docSema>;
export const notSema = z.object({ title: z.string().trim().min(1, "Ders notunun başlığını yazın.").max(200), subject: z.string().trim().max(120).nullable(), grade: z.number().int().min(1).max(12).nullable(), topic: z.string().trim().max(200).nullable(), doc: docSema });
export type NotGirdi = z.infer<typeof notSema>;
export const yeniId = () => crypto.randomUUID().slice(0, 8);
export function yeniBlok(t: BlokTur, tur: KutuTur = "bilgi"): Blok {
  const id = yeniId();
  switch (t) {
    case "baslik": return { id, t, seviye: 1, metin: "" };
    case "paragraf": return { id, t, metin: "" };
    case "liste": return { id, t, sirali: false, maddeler: [""] };
    case "kutu": return { id, t, tur, baslik: KUTULAR[tur], metin: "" };
    case "ornek": return { id, t, baslik: "Örnek", soru: "", cozum: "" };
    case "formul": return { id, t, tex: "", aciklama: "" };
    case "tablo": return { id, t, baslik: "", ustSatir: true, satirlar: [["", "", ""], ["", "", ""], ["", "", ""]] };
    case "gorsel": return { id, t, path: "", w: 1, h: 1, en: 60, hiza: "orta", aciklama: "" };
    case "sayfa": return { id, t };
  }
}
export const blokMetni = (b: Blok): string => b.t === "baslik" || b.t === "paragraf" ? b.metin : b.t === "liste" ? b.maddeler.join("\n") : b.t === "kutu" ? b.metin : b.t === "ornek" ? [b.soru, b.cozum].filter(Boolean).join("\n") : b.t === "formul" ? `$${b.tex}$` : b.t === "tablo" ? b.satirlar.map((r) => r.join(" | ")).join("\n") : b.t === "gorsel" ? b.metin ?? b.aciklama : "";
/** Bloğu başka türe çevirir; metin kaybolmaz. */
export function cevir(b: Blok, t: BlokTur, tur?: KutuTur): Blok {
  const m = blokMetni(b).trim(), n: Blok = { ...yeniBlok(t, tur), id: b.id, ...(b.kaynak ? { kaynak: b.kaynak } : {}) };
  if (n.t === "baslik") n.metin = m.replace(/\n+/g, " ");
  else if (n.t === "paragraf") n.metin = m;
  else if (n.t === "liste") { const l = m.split("\n").map((x) => x.replace(/^[•\-–]\s*/, "").trim()).filter(Boolean); n.maddeler = l.length ? l.slice(0, 200) : [""]; }
  else if (n.t === "kutu") { n.metin = b.t === "liste" ? m.split("\n").map((x) => `• ${x}`).join("\n") : m; if (b.t === "kutu" && b.baslik && b.baslik !== KUTULAR[b.tur]) n.baslik = b.baslik; }
  else if (n.t === "ornek") n.soru = m;
  else if (n.t === "formul") n.tex = m.replace(/^\$|\$$/g, "").replace(/\n+/g, " ").slice(0, 3000);
  else if (n.t === "tablo" && m) {
    const l = m.split("\n").slice(0, 120).map((x) => x.split(/\t|\s{2,}|\s*\|\s*/).slice(0, 12).map((c) => c.slice(0, 4000))), w = Math.max(...l.map((r) => r.length));
    n.satirlar = l.map((r) => [...r, ...Array<string>(w - r.length).fill("")]);
  }
  return n;
}
export const gorselYollari = (d: NotDoc) => [...new Set(d.bloklar.flatMap((b) => (b.t === "gorsel" && b.path ? [b.path] : [])))];
