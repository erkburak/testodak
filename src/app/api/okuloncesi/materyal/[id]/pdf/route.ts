import { akis } from "@/lib/akis"; import { AppError, api, limit } from "@/lib/api"; import { withUser } from "@/lib/db"; import { docSayfa, kapakli } from "@/lib/okuloncesi/belge"; import { sahnePdf } from "@/lib/okuloncesi/pdf"; import { kayitGetir, oo, parcalar, slug } from "@/lib/okuloncesi/sunucu"; import { TURLER } from "@/lib/okuloncesi/tanim"; import { parcaAd } from "@/lib/okuloncesi/uret";
export const maxDuration = 120;
/** ?indir=1 &ekler=1 (haftalık plana bağlı çalışma kağıtları) &ozet=1 (yalnızca haftanın tablosu). Paketler kapak ve içindekilerle tek PDF olur. */
export const GET = api(async (req, { user, params }) => {
  oo(user); await limit(`oopdf:${user.id}`, 60, 60, "Çok sık PDF oluşturuyorsunuz. Birkaç saniye bekleyin."); const p = req.nextUrl.searchParams, { k, l } = await withUser(user.id, async (tx) => { const k = await kayitGetir(tx, params.id); return { k, l: k.kind === "paket" || p.get("ekler") ? await parcalar(tx, k.id) : [] }; });
  let s; if (k.doc.t === "paket") { if (!l.length) throw new AppError("Pakette materyal kalmamış."); s = kapakli(k.title, k.doc, l.map((x) => ({ baslik: x.title, tur: parcaAd(x.source) ?? TURLER[x.kind].ad, sayfalar: docSayfa(x.title, x.doc) }))); } else { s = docSayfa(k.title, k.doc); if (p.get("ozet")) s = s.slice(0, 1); s = [...s, ...l.flatMap((x) => docSayfa(x.title, x.doc))]; }
  const kart = k.doc.t === "sahne", pdf = await sahnePdf(s, k.title, k.doc.t === "paket" ? { numara: 1 } : kart || s.length < 2 ? {} : { numara: 0 });
  return akis(pdf, { "content-type": "application/pdf", "content-disposition": `${p.get("indir") ? "attachment" : "inline"}; filename="${slug(k.title)}.pdf"`, "cache-control": "no-store", "x-sayfa": String(s.length) });
});
