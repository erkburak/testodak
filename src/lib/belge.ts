import "server-only";
import { withUser } from "./db";
import { removeFiles } from "./storage";
/** Başka bir kaydın kullanmadığı kırpım dosyalarını siler. */
export async function dropImages(token: string, uid: string, paths: (string | null)[]) {
  const l = [...new Set(paths.filter((p): p is string => !!p && p.startsWith(uid + "/")))]; if (!l.length) return;
  const used = await withUser(uid, (tx) => tx`select path from question_images where path in ${tx(l)} union select image_path from extracted_questions where image_path in ${tx(l)} union select shared_path from extracted_questions where shared_path in ${tx(l)} union select p from exam_drafts, unnest(paths) p where p in ${tx(l)}`);
  const u = new Set(used.map((r) => r.path)); const free = l.filter((p) => !u.has(p)); if (free.length) await removeFiles(token, free);
}
