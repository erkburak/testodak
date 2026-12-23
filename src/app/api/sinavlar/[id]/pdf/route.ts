import JSZip from "jszip";
import { AppError, api, limit, uuid } from "@/lib/api";
import { withUser } from "@/lib/db";
import { renderExam, type PdfItem } from "@/lib/exam-pdf/render";
import { loadExam } from "@/lib/sinav-veri";
import { getFile } from "@/lib/storage";
export const maxDuration = 120;
const slug = (s: string) => s.toLocaleLowerCase("tr").replace(/[ğüşıöç]/g, (c) => ({ ğ: "g", ü: "u", ş: "s", ı: "i", ö: "o", ç: "c" })[c]!).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "sinav";
/** ?tur=sinav|anahtar|zip &kitapcik=A &indir=1 */
export const GET = api(async (req, { user, params, token }) => {
  const id = uuid(params.id), p = req.nextUrl.searchParams, kind = p.get("tur") ?? "sinav", code = p.get("kitapcik") ?? ""; await limit(`pdf:${user.id}`, 60, 60, "Çok sık PDF oluşturuyorsunuz. Birkaç saniye bekleyin.");
  const { e, logoPath } = await withUser(user.id, async (tx) => ({ e: await loadExam(tx, id), logoPath: (await tx`select logo_path from teacher_settings`)[0]?.logo_path as string | null })); if (!e.items.length) throw new AppError("Önce sınava soru ekleyin.");
  const images = new Map<string, Buffer>(), paths = kind === "anahtar" ? [] : [...new Set(e.items.flatMap((i) => i.q.images.filter((x) => i.q.use_image || x.kind !== "orijinal").map((x) => x.path)))];
  for (let i = 0; i < paths.length; i += 8) await Promise.all(paths.slice(i, i + 8).map(async (x) => images.set(x, await getFile(token, x))));
  const pro = user.limits.filigransiz, settings = pro ? e.settings : { ...e.settings, filigran: "", logo: false }, logo = settings.logo && logoPath ? await getFile(token, logoPath).catch(() => null) : null;
  const items = (c: string): PdfItem[] => { const b = e.booklets.find((x) => x.code === c); if (!c) return e.items.map((i) => ({ q: i.q, points: i.points, optionOrder: "", answer: i.q.answer })); if (!b) throw new AppError("Bu kitapçık bulunamadı. Kitapçıkları yeniden oluşturun.", 404); return b.rows.map((r) => { const i = e.items.find((x) => x.q.id === r.question_id); if (!i) throw new AppError("Sorular değişmiş. Kitapçıkları yeniden oluşturun."); return { q: i.q, points: i.points, optionOrder: r.option_order, answer: i.q.type === "coktan_secmeli" ? r.answer : i.q.answer }; }); };
  const make = (c: string, mode: "sinav" | "anahtar") => renderExam({ title: e.title, grade: e.grade, subject: e.subject, duration: e.duration_min, settings, items: items(c), booklet: c || undefined, images, logo, brand: !pro, mode }), name = slug(e.title);
  if (kind === "zip") { const z = new JSZip(), codes = e.booklets.length ? e.booklets.map((b) => b.code) : [""]; for (const c of codes) { const n = c ? `${name}-${c.toLowerCase()}-kitapcigi` : name; z.file(`${n}.pdf`, await make(c, "sinav")); if (e.settings.cevapAnahtari) z.file(`${n}-cevap-anahtari.pdf`, await make(c, "anahtar")); } return new Response(new Uint8Array(await z.generateAsync({ type: "uint8array", compression: "STORE" })), { headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${name}.zip"`, "cache-control": "no-store" } }); }
  const f = `${name}${code ? `-${code.toLowerCase()}-kitapcigi` : ""}${kind === "anahtar" ? "-cevap-anahtari" : ""}.pdf`;
  return new Response(new Uint8Array(await make(code, kind === "anahtar" ? "anahtar" : "sinav")), { headers: { "content-type": "application/pdf", "content-disposition": `${p.get("indir") ? "attachment" : "inline"}; filename="${f}"`, "cache-control": "no-store" } });
});
