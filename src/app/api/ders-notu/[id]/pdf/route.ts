import { akis } from "@/lib/akis";
import { AppError, api, limit } from "@/lib/api";
import { withUser } from "@/lib/db";
import { BASKILAR, type Baski } from "@/lib/not/model";
import { notPdf } from "@/lib/not/pdf";
import { gorseller, notGetir } from "@/lib/not/sunucu";
import { getFile } from "@/lib/storage";
export const maxDuration = 120;
const slug = (s: string) => s.toLocaleLowerCase("tr").replace(/[ğüşıöç]/g, (c) => ({ ğ: "g", ü: "u", ş: "s", ı: "i", ö: "o", ç: "c" })[c]!).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "ders-notu";
/** ?baski=renkli|ekonomik|siyah &indir=1 &onizleme=1 */
export const GET = api(async (req, { user, params, token }) => {
  const p = req.nextUrl.searchParams, onizleme = !!p.get("onizleme"); await limit(`notpdf:${user.id}`, 90, 60, "Çok sık PDF oluşturuyorsunuz. Birkaç saniye bekleyin.");
  const n = await notGetir(user.id, params.id), b = p.get("baski"); if (b) { if (!BASKILAR.some(([k]) => k === b)) throw new AppError("Baskı seçeneği geçersiz."); n.doc.tasarim.baski = b as Baski; }
  const logoPath = n.doc.tasarim.logo && user.limits.filigransiz ? ((await withUser(user.id, (tx) => tx`select logo_path from teacher_settings`))[0]?.logo_path as string | null) : null;
  if (!user.limits.filigransiz) n.doc.tasarim.filigran = "";
  const [images, logo] = await Promise.all([gorseller(token, n.doc), logoPath ? getFile(token, logoPath).catch(() => null) : null]);
  const r = await notPdf({ ...n, images, logo, isaret: onizleme });
  return akis(r.pdf, { "content-type": "application/pdf", "content-disposition": `${p.get("indir") ? "attachment" : "inline"}; filename="${slug(n.title)}.pdf"`, "cache-control": "no-store", "x-sayfa": String(r.sayfa) });
});
