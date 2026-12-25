/** Bütün üreteçlerin ortak kapısı ve çok parçalı setler. */
import { kesYapistir, pano, type PanoAyar } from "./atolye"; import type { Doc, Paket } from "./belge";
import { aileUret, degerlendirmeFormu, etkinlikUret, gunlukUret, haftaUret, oyunUret, sesOyunu, veliUret, type EtkinlikAyar, type OyunTur, type VeliAyar } from "./icerik"; import { hikayeUret, KAHRAMAN, type HikayeAyar } from "./hikaye"; import { adi, calisma, materyal, temaOf, varsayilan, type Ayar } from "./kagit"; import { CALISMALAR, KESLER, MATERYALLER, type Calisma, type Kategori, type Kes, type Materyal, type Tur, type Yas } from "./tanim"; import type { PaletKod } from "./temalar";
/** kaynak: aynı parçayı yeniden üretmeye yarayan anahtar */
export interface Uretim { kind: Tur; title: string; doc: Doc; kaynak: string }
export interface SetAyar { konu: string; tema: string; yas: Yas; palet: PaletKod; stil: Ayar["stil"]; cocuk: number; tohum: number }
type P = [string, string, string, Tur, (a: SetAyar) => { baslik: string; doc: Doc }];
const A = (a: SetAyar, e: Partial<Ayar> = {}) => varsayilan({ konu: a.konu, tema: a.tema, yas: a.yas, palet: a.palet, stil: a.stil, tohum: a.tohum, ...e }), sh = (baslik: string, sayfalar: import("./sahne").Sayfa[]) => ({ baslik, doc: { t: "sahne" as const, sayfalar } }), bl = (r: { baslik: string; doc: Doc }, a: SetAyar) => ({ baslik: r.baslik, doc: { ...r.doc, palet: a.palet } as Doc });
const et = (a: SetAyar, kategori: Kategori, k = 0) => bl(etkinlikUret({ konu: a.konu, tema: a.tema, yas: a.yas, kategori, sure: 30, cocuk: a.cocuk, zorluk: "orta", duzen: "kucuk", ortam: "Sınıf", malzeme: "", kazanim: "", tohum: a.tohum + k }), a);
const hik = (a: SetAyar) => { const t = temaOf(a), l = KAHRAMAN, k = l.find(([c]) => t.cizim.includes(c)) ?? l[a.tohum % l.length], b = l.filter((x) => x !== k)[a.tohum % (l.length - 1)], d = (["arkadaslik", "paylasma", "yardimlasma", "hayvan", "doga", "empati"] as const)[({ hayvanlar: 3, doga: 4, ilkbahar: 4, beslenme: 1, meslekler: 2 } as Record<string, number>)[t.kod] ?? a.tohum % 6], r = hikayeUret({ konu: a.konu, tema: a.tema, deger: t.kod === "temizlik" ? "temizlik" : t.kod === "duygular" ? "duygu" : d, ad: k[1], kahraman: k[0], arkadas: b[0], arkadasAd: b[1], yas: a.yas, uzun: "kisa", palet: a.palet, tohum: a.tohum }); return sh(r.baslik, r.sayfalar); };
/** Tek konudan on materyal */
export const ON: P[] = [
  ["etkinlik", "Etkinlik planı", "boya-paleti", "etkinlik", (a) => et(a, (["turkce", "sanat", "fen", "oyun"] as const)[a.tohum % 4])],
  ["boyama", "Boyama sayfası", "pastel-boya", "calisma", (a) => sh(`${a.konu}: boyama sayfası`, calisma("boyama", A(a, { sayfa: 2, baslik: `${a.konu}: Boyama` })))],
  ["eslestirme", "Eşleştirme çalışması", "eldiven", "calisma", (a) => sh(`${a.konu}: eşleştirme`, calisma("eslestirme", A(a)))],
  ["hafiza", "Hafıza kartları", "yapboz", "materyal", (a) => sh(`${a.konu}: hafıza kartları`, materyal("k-hafiza", A(a, { kart: "kucuk" })))],
  ["iliski", "Yaşam alanları ve ilişkiler", "agac", "calisma", (a) => sh(`${a.konu}: kim kimle ilgili`, calisma("iliski", A(a)))],
  ["ses", "Sesini ve hareketini tanıma oyunu", "davul", "oyun", (a) => bl(sesOyunu(a.konu, a.tema, a.yas), a)],
  ["hikaye", "Resimli hikâye", "ayi", "hikaye", hik],
  ["sayi", "Sayı etkinliği", "ugur-bocegi", "calisma", (a) => sh(`${a.konu}: sayıları öğreniyorum`, calisma("sayi", A(a)))],
  ["kes", "Kes-yapıştır etkinliği", "makas", "kes", (a) => sh(`${a.konu}: kes ve yapıştır`, kesYapistir("figur", A(a)))],
  ["degerlendirme", "Değerlendirme çalışması", "mutlu", "calisma", (a) => sh(`${a.konu}: değerlendirme`, calisma("degerlendirme", A(a)))],
];
/** Etkinlik paketi: günlük akıştan değerlendirme formuna on bir parça */
export const PAKET: P[] = [
  ["akis", "Günlük etkinlik akışı", "gunes", "gunluk", (a) => bl(gunlukUret(a.konu, a.tema, a.yas, a.tohum), a)], ["ana1", "Birinci ana etkinlik", "papagan", "etkinlik", (a) => et(a, "turkce", 1)], ["ana2", "İkinci ana etkinlik", "buyutec", "etkinlik", (a) => et(a, "fen", 2)], ["sanat", "Sanat etkinliği", "boya-paleti", "etkinlik", (a) => et(a, "sanat", 3)],
  ["oyun", "Hareketli oyun", "balon", "oyun", (a) => bl(oyunUret("hareket", a.konu, a.tema, a.yas, a.tohum), a)], ["hikaye", "Hikâye", "ayi", "hikaye", hik], ["calisma1", "Birinci çalışma kağıdı", "kalem", "calisma", (a) => sh(`${a.konu}: sayıları öğreniyorum`, calisma("sayi", A(a)))], ["calisma2", "İkinci çalışma kağıdı", "kelebek", "calisma", (a) => sh(`${a.konu}: örüntü tamamlama`, calisma("oruntu", A(a)))],
  ["boyama", "Boyama sayfası", "pastel-boya", "calisma", (a) => sh(`${a.konu}: boyama sayfası`, calisma("boyama", A(a, { baslik: `${a.konu}: Boyama` })))], ["aile", "Aile katılımı", "ev", "etkinlik", (a) => bl(aileUret(a.konu, a.tema, a.yas), a)], ["form", "Değerlendirme formu", "mutlu", "etkinlik", (a) => bl(degerlendirmeFormu(a.konu, a.tema, a.yas), a)],
];
export type SetTur = "on" | "paket"; const SET = { on: ON, paket: PAKET };
export function parcaUret(set: SetTur, kod: string, a: SetAyar): Uretim { const p = SET[set].find(([k]) => k === kod); if (!p) throw new Error("Parça bulunamadı"); const r = p[4](a); return { kind: p[3], title: r.baslik, doc: r.doc, kaynak: `${set}:${kod}` }; }
export const parcaAd = (kaynak: string | null | undefined) => { const [s, k] = (kaynak ?? "").split(":"); return SET[s as SetTur]?.find(([x]) => x === k)?.[1]; };
export const paketDoc = (a: SetAyar, alt: string): Paket => ({ t: "paket", tema: a.tema, palet: a.palet, bilgi: [`${a.yas} ay`], alt });
/** Kaydedilen her üretim, ayarlarıyla birlikte saklanır; düzenleyicideki "yeniden oluştur" aynı kapıdan geçer. */
export type Params = { u: "etkinlik"; a: EtkinlikAyar } | { u: "calisma"; tur: Calisma; a: Ayar } | { u: "materyal"; tur: Materyal; a: Ayar } | { u: "kes"; tur: Kes; a: Ayar } | { u: "pano"; a: PanoAyar } | { u: "hafta" | "gunluk"; konu: string; tema: string; yas: Yas; tohum: number; tarih?: string } | { u: "oyun"; tur: OyunTur; konu: string; tema: string; yas: Yas; tohum: number } | { u: "hikaye"; a: HikayeAyar } | { u: "veli"; a: VeliAyar } | { u: "set"; set: SetTur; kod: string; a: SetAyar };
const U = (kind: Tur, r: { baslik: string; doc: Doc }): Uretim => ({ kind, title: r.baslik.slice(0, 200), doc: r.doc, kaynak: "" });
const kagitAd = (a: Ayar, ad: string) => a.baslik || `${a.konu}: ${ad.toLocaleLowerCase("tr")}`;
export function uret(p: Params): Uretim {
  switch (p.u) {
    case "etkinlik": return U("etkinlik", etkinlikUret(p.a)); case "calisma": return U("calisma", sh(kagitAd(p.a, CALISMALAR.find(([k]) => k === p.tur)![1]), calisma(p.tur, p.a))); case "materyal": return U("materyal", sh(kagitAd(p.a, MATERYALLER.find(([k]) => k === p.tur)![1]), materyal(p.tur, p.a)));
    case "kes": return U("kes", sh(kagitAd(p.a, KESLER.find(([k]) => k === p.tur)![1]), kesYapistir(p.tur, p.a))); case "pano": return U("pano", sh(`Pano: ${p.a.baslik}`, pano(p.a))); case "hafta": return U("hafta", haftaUret(p.konu, p.tema, p.yas, p.tohum)); case "gunluk": return U("gunluk", gunlukUret(p.konu, p.tema, p.yas, p.tohum, p.tarih));
    case "oyun": return U("oyun", oyunUret(p.tur, p.konu, p.tema, p.yas, p.tohum)); case "hikaye": { const r = hikayeUret(p.a); return U("hikaye", sh(r.baslik, r.sayfalar)); } case "veli": return U("veli", veliUret(p.a)); case "set": return parcaUret(p.set, p.kod, p.a);
  }
}
export const tohumla = (p: Params, n = 1): Params => ("a" in p ? { ...p, a: { ...p.a, tohum: p.a.tohum + n } } : { ...p, tohum: p.tohum + n }) as Params;
export { adi };
