import "server-only";
import sharp from "sharp";
import { AppError, uuid } from "../api";
import { withUser } from "../db";
import { getFile } from "../storage";
import { docSema, gorselYollari, type NotDoc } from "./model";
export interface NotKaydi { id: string; title: string; subject: string | null; grade: number | null; topic: string | null; doc: NotDoc; version: number }
export async function notGetir(uid: string, id: string): Promise<NotKaydi> {
  const [r] = await withUser(uid, (tx) => tx`select id, title, subject, grade, topic, doc, version from lesson_notes where id = ${uuid(id)}`); if (!r) throw new AppError("Ders notu bulunamadı.", 404);
  return { ...(r as unknown as NotKaydi), doc: docSema.parse(r.doc) };
}
/** Görseller yalnızca öğretmenin kendi klasöründen kullanılabilir. */
export function yollariDenetle(d: NotDoc, uid: string) { for (const p of gorselYollari(d)) if (!p.startsWith(`${uid}/`) || p.includes("..")) throw new AppError("Görsel yolu geçersiz. Görseli yeniden ekleyin."); }
/** Önizleme sık yenilenir; hazırlanan görseller kısa süre bellekte tutulur. */
const bellek = new Map<string, Buffer>(); let boyut = 0; const SINIR = 48 * 1048576;
export async function gorseller(token: string, d: NotDoc): Promise<Map<string, Buffer>> {
  const out = new Map<string, Buffer>(), gri = d.tasarim.baski === "siyah", l = gorselYollari(d);
  for (let i = 0; i < l.length; i += 6) await Promise.all(l.slice(i, i + 6).map(async (p) => {
    const k = `${gri}:${p}`, v = bellek.get(k); if (v) { bellek.delete(k); bellek.set(k, v); out.set(p, v); return; }
    let ham: Buffer; try { ham = await getFile(token, p); } catch (e) { if (e instanceof AppError) return; throw e; } // silinmiş görsel notun geri kalanını engellemez
    let s = sharp(ham, { limitInputPixels: 60_000_000 }).rotate().resize({ width: 2400, height: 3400, fit: "inside", withoutEnlargement: true }).flatten({ background: "#fff" }); s = gri ? s.grayscale() : s.toColourspace("srgb"); const b = await s.jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toBuffer().catch(() => null); if (!b) return;
    out.set(p, b); bellek.set(k, b); boyut += b.length; for (const [e, f] of bellek) { if (boyut <= SINIR) break; bellek.delete(e); boyut -= f.length; }
  }));
  return out;
}
