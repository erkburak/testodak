import "server-only";
import { AppError } from "./errors";
import { json, withUser } from "./db";
import { checkFile } from "./dosya";
import { inkCount, tightBox } from "./pdf/ink";
import { analyze } from "./pdf/pipeline";
import { buildLines, parseOptions } from "./pdf/segment";
import type { Region } from "./pdf/types";
import { getFile, putFile, removeFiles } from "./storage";
/** Verilen alanları özgün dosyadan yeniden keser; metin katmanı varsa metni de yeniden okur. */
export async function recrop(token: string, uid: string, doc: { path: string }, regions: Region[], number: number, trim: boolean) {
  const data = await getFile(token, doc.path), only = [...new Set(regions.map((r) => r.page))].sort((a, b) => a - b);
  const a = await analyze(data, checkFile(data), { maxPages: 200, only, ocr: false });
  const out = regions.map((r) => {
    const p = a.pages.find((x) => x.no === r.page); if (!p) throw new AppError("Sayfa bulunamadı.", 404);
    let b = { x: Math.max(0, r.x), y: Math.max(0, r.y), w: 0, h: 0 }; b = { ...b, w: Math.min(p.width - b.x, r.w), h: Math.min(p.height - b.y, r.h) };
    if (b.w < 8 || b.h < 8) throw new AppError("Kırpma alanı çok küçük.");
    if (!inkCount(p.ink, b)) throw new AppError("Seçilen alan boş görünüyor.");
    const t = trim ? tightBox(p.ink, b) : null;
    if (t) { const x = Math.max(b.x, t.x - 4), y = Math.max(b.y, t.y - 4); b = { x, y, w: Math.min(b.x + b.w, t.x + t.w + 4) - x, h: Math.min(b.y + b.h, t.y + t.h + 4) - y }; }
    return { page: r.page, ...b };
  });
  const c = await a.store.crop(out, number), path = `${uid}/soru/${crypto.randomUUID()}.png`; await putFile(token, path, c.png, "image/png");
  const inside = out.flatMap((r) => { const p = a.pages.find((x) => x.no === r.page)!; return p.source === "metin" ? buildLines(p.words.filter((w) => { const x = w.box.x + w.box.w / 2, y = w.box.y + w.box.h / 2; return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; })) : []; });
  const o = inside.length ? parseOptions(inside) : null;
  return { regions: out, path, w: c.w, h: c.h, num: c.num, text: o ? { body: o.stem.replace(new RegExp(`^${number}\\s*[.)\\-–]+\\s*`), "").trim(), options: o.options } : null };
}
export async function saveCrop(uid: string, id: string, r: Awaited<ReturnType<typeof recrop>>, extra: { number?: number; keepText?: boolean } = {}) {
  return withUser(uid, async (tx) => {
    const [old] = await tx`select image_path, question_id from extracted_questions where id = ${id}`; if (!old) throw new AppError("Soru bulunamadı.", 404);
    await tx`delete from question_crop_regions where extracted_id = ${id} and not shared`;
    await tx`insert into question_crop_regions ${tx(r.regions.map((g, i) => ({ extracted_id: id, owner_id: uid, page_no: g.page, x: g.x, y: g.y, w: g.w, h: g.h, position: i, shared: false })))}`;
    await tx`update extracted_questions set image_path = ${r.path}, image_w = ${r.w}, image_h = ${r.h}, crop_confidence = 1, warnings = '{}', analysis = coalesce(analysis, '{}') || ${json({ numara: r.num })} where id = ${id}`;
    if (r.text && !extra.keepText) await tx`update extracted_questions set body = ${r.text.body}, options = ${json(r.text.options)}, text_confidence = 0.8 where id = ${id}`;
    await syncQuestion(tx, id); return old.image_path as string | null;
  });
}
/** Onaylanmış soru yeniden kırpılır ya da düzeltilirse bankadaki kaydı da güncellenir. */
export async function syncQuestion(tx: Parameters<Parameters<typeof withUser>[1]>[0], id: string) {
  const [x] = await tx`select * from extracted_questions where id = ${id}`; if (!x?.question_id) return;
  await tx`update questions set body = ${x.body}, answer = coalesce(${x.answer}, answer), extra = (extra - 'numara') || ${json(x.analysis?.numara ? { numara: x.analysis.numara } : {})} where id = ${x.question_id}`;
  await tx`update question_images set path = ${x.image_path}, width = ${x.image_w}, height = ${x.image_h} where question_id = ${x.question_id} and kind = 'orijinal'`;
  await tx`delete from question_options where question_id = ${x.question_id}`;
  if (x.options.length) await tx`insert into question_options ${tx((x.options as { label: string; text: string }[]).map((o) => ({ question_id: x.question_id, label: o.label, body: o.text })))}`;
}
/** Başka bir kaydın kullanmadığı kırpım dosyalarını siler. */
export async function dropImages(token: string, uid: string, paths: (string | null)[]) {
  const l = [...new Set(paths.filter((p): p is string => !!p && p.startsWith(uid + "/")))]; if (!l.length) return;
  const used = await withUser(uid, (tx) => tx`select path from question_images where path in ${tx(l)} union select image_path from extracted_questions where image_path in ${tx(l)} union select shared_path from extracted_questions where shared_path in ${tx(l)}`);
  const u = new Set(used.map((r) => r.path)); const free = l.filter((p) => !u.has(p)); if (free.length) await removeFiles(token, free);
}
