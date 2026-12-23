import "server-only";
import { AppError } from "./errors";
const base = () => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object`, BUCKET = "dosyalar";
const head = (t: string) => ({ authorization: `Bearer ${t}`, apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! });
const enc = (p: string) => p.split("/").map(encodeURIComponent).join("/");
/** Depo istekleri öğretmenin kendi oturumuyla yapılır; klasör yetkisini Supabase denetler. */
export async function putFile(token: string, path: string, data: Buffer, mime: string) {
  const r = await fetch(`${base()}/${BUCKET}/${enc(path)}`, { method: "POST", headers: { ...head(token), "content-type": mime, "x-upsert": "true", "cache-control": "max-age=31536000" }, body: new Uint8Array(data) });
  if (!r.ok) throw new Error(`Depoya yazılamadı (${r.status}): ${(await r.text()).slice(0, 200)}`);
}
export async function getFile(token: string, path: string) {
  const r = await fetch(`${base()}/${BUCKET}/${enc(path)}`, { headers: head(token), cache: "no-store" });
  if (!r.ok) throw new AppError("Dosya bulunamadı. Yeniden yükleyin.", 404);
  return Buffer.from(await r.arrayBuffer());
}
export async function signFile(token: string, path: string) {
  const r = await fetch(`${base()}/sign/${BUCKET}/${enc(path)}`, { method: "POST", headers: { ...head(token), "content-type": "application/json" }, body: JSON.stringify({ expiresIn: 3600 }) });
  if (!r.ok) throw new AppError("Dosya bulunamadı.", 404);
  const { signedURL } = await r.json();
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1${signedURL}`;
}
export async function removeFiles(token: string, paths: string[]) {
  for (let i = 0; i < paths.length; i += 100) await fetch(`${base()}/${BUCKET}`, { method: "DELETE", headers: { ...head(token), "content-type": "application/json" }, body: JSON.stringify({ prefixes: paths.slice(i, i + 100) }) }).catch(() => {});
}
