import sharp from "sharp";
import { api, AppError, limit } from "@/lib/api";
import { filigranSil } from "@/lib/kirp/filigran";
export const maxDuration = 60;
const TUR = new Set(["image/png", "image/jpeg", "image/webp"]);
async function coz(f: unknown, boyut?: { w: number; h: number }) {
  if (!(f instanceof File) || !TUR.has(f.type) || f.size > 4_400_000) throw new AppError("Soru görseli okunamadı ya da çok büyük.");
  try { let s = sharp(Buffer.from(await f.arrayBuffer()), { limitInputPixels: 40_000_000 }).flatten({ background: "#fff" }).toColourspace("srgb"); if (boyut) s = s.resize(boyut.w, boyut.h, { fit: "fill" }); const { data, info } = await s.ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { px: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), w: info.width, h: info.height }; }
  catch { throw new AppError("Soru görseli okunamadı."); }
}
/** Filigran temizleme. Paket denetimi atlatılamasın diye işlem sunucuda yapılır; görsel saklanmaz. */
export const POST = api(async (req, { user }) => {
  if (!user.limits.filigran_sil) throw new AppError("Filigran silme ücretli paketlerde kullanılabilir.", 402); if (!user.filigranOnay) throw new AppError("Önce filigran uyarısını okuyup kabul edin.", 403);
  await limit(`filigran:${user.id}`, 600, 3600, "Bir saatte en fazla 600 filigran işlemi yapabilirsiniz."); let f: FormData; try { f = await req.formData(); } catch { throw new AppError("İstek okunamadı."); }
  const r = await coz(f.get("gorsel")), k = f.get("katman"), katman = k ? (await coz(k, r)).px : null, x = Number(f.get("x")), y = Number(f.get("y")), nokta = f.has("x") && x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null, s = filigranSil(r, { katman, nokta });
  if (s.oran < 0.0004) return { bulundu: false };
  const c = sharp(s.px, { raw: { width: r.w, height: r.h, channels: 4 } }).removeAlpha(); let b = await c.clone().png({ compressionLevel: 8 }).toBuffer(), t = "image/png"; if (b.length > 900_000) { b = await c.jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toBuffer(); t = "image/jpeg"; }
  return new Response(new Uint8Array(b), { headers: { "content-type": t, "cache-control": "no-store" } });
});
