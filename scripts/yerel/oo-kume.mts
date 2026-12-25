import { ON, PAKET, parcaUret, paketDoc } from "../../src/lib/okuloncesi/uret"; import { docSayfa, kapakli } from "../../src/lib/okuloncesi/belge"; import { etkinlikUret, haftaUret } from "../../src/lib/okuloncesi/icerik"; import { DEGERLER, hikayeUret, KAHRAMAN } from "../../src/lib/okuloncesi/hikaye"; import { KATEGORILER } from "../../src/lib/okuloncesi/tanim";
import * as K from "../../src/lib/okuloncesi/kagit"; import * as A from "../../src/lib/okuloncesi/atolye"; import { KESLER } from "../../src/lib/okuloncesi/tanim"; import { TEMALAR } from "../../src/lib/okuloncesi/temalar"; import type { Sayfa } from "../../src/lib/okuloncesi/sahne";
export async function kume(k: string): Promise<Sayfa[]> {
  const a = (i: number, e = {}) => K.varsayilan({ tema: TEMALAR[i % TEMALAR.length].kod, yas: (["36-48", "48-60", "60-72"] as const)[i % 3], tohum: i + 1, ...e });
  if (k === "kes") return KESLER.flatMap(([t], i) => A.kesYapistir(t, a(i))); if (k === "pano") return A.pano({ ...A.panoVarsayilan("23nisan"), etiket: ["Pazartesi", "Arkadaşımı dinlerim"] });
  const S = { konu: "Hayvanlar", tema: "hayvanlar", yas: "48-60" as const, palet: "nane" as const, stil: "neseli" as const, cocuk: 18, tohum: 1 };
  if (k === "on" || k === "paket") return kapakli("4 Yaş: Hayvanlar", paketDoc(S, "Etkinlik paketi"), (k === "on" ? ON : PAKET).map((p) => { const r = parcaUret(k, p[0], S); return { baslik: r.title, tur: p[1], sayfalar: docSayfa(r.title, r.doc) }; }));
  if (k === "hafta") { const h = haftaUret("Sonbahar", "sonbahar", "48-60"); return docSayfa(h.baslik, h.doc); }
  if (k === "hikaye") return DEGERLER.flatMap(([d], i) => hikayeUret({ konu: "x", tema: "doga", deger: d, ad: KAHRAMAN[i][1], kahraman: KAHRAMAN[i][0], arkadas: KAHRAMAN[i + 5][0], arkadasAd: KAHRAMAN[i + 5][1], yas: "60-72", uzun: "uzun", palet: (["lila", "nane", "gok", "seftali"] as const)[i % 4], tohum: 1 }).sayfalar.slice(0, i ? 3 : 20));
  if (k === "etkinlik") return KATEGORILER.flatMap(([c], i) => { const e = etkinlikUret({ konu: "Deniz canlıları", tema: "deniz", yas: "48-60", kategori: c, sure: 30, cocuk: 18, zorluk: "orta", duzen: "kucuk", ortam: "Sınıf", malzeme: "", kazanim: "", tohum: i }); return docSayfa(e.baslik, e.doc).slice(0, i < 3 ? 9 : 1); });
  return [];
}
