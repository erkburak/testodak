"use client";
/** Yarım kalan çalışma yalnızca bu tarayıcıda, kullanıcıya ayrı anahtarla saklanır. */
const open = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open("testodak-kirp", 1); r.onupgradeneeded = () => r.result.createObjectStore("k"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T | undefined> {
  try { const d = await open(); try { return await new Promise<T>((ok, no) => { const t = d.transaction("k", mode), r = fn(t.objectStore("k")); t.oncomplete = () => ok(r.result as T); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } } catch { return undefined; /* gizli pencere ya da dolu disk: çalışma saklanmaz, sayfa çalışmayı sürdürür */ }
}
export const oku = <T,>(k: string) => run<T>("readonly", (s) => s.get(k));
export const yaz = (k: string, v: unknown) => run("readwrite", (s) => s.put(v, k));
export const anahtarlar = () => run<string[]>("readonly", (s) => s.getAllKeys());
export const sil = (k: string) => run("readwrite", (s) => s.delete(k));
