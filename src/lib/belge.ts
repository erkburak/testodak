import "server-only";
import { sql, withUser } from "./db";
import { AppError } from "./errors";
import { GORSEL_YOK } from "./taslak";
import { removeFiles } from "./storage";
/** Açık bir çalışmanın görselleri, sınavı ya da taslağı silinince gitmiş olabilir; tarayıcı bu yanıtı alınca hepsini yeniden yükler. */
export async function gorselleriDogrula(uid: string, paths: string[]) {
  const l = [...new Set(paths)]; if (l.some((p) => !p.startsWith(uid + "/") || p.includes(".."))) throw new AppError("Görsel yolu geçersiz.", 403);
  const [r] = await sql`select count(*)::int as n from storage.objects where bucket_id = 'dosyalar' and name in ${sql(l)}`; if (r.n < l.length) throw new AppError(GORSEL_YOK, 409);
}
/** Başka bir kaydın kullanmadığı kırpım dosyalarını siler. */
export async function dropImages(token: string, uid: string, paths: (string | null)[]) {
  const l = [...new Set(paths.filter((p): p is string => !!p && p.startsWith(uid + "/")))]; if (!l.length) return;
  const used = await withUser(uid, (tx) => tx`select path from question_images where path in ${tx(l)} union select p from exam_drafts, unnest(paths) p where p in ${tx(l)}`);
  const u = new Set(used.map((r) => r.path)); const free = l.filter((p) => !u.has(p)); if (free.length) await removeFiles(token, free);
}
