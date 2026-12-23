import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
function key() {
  const k = Buffer.from(process.env.APP_ENCRYPTION_KEY ?? "", "base64");
  if (k.length !== 32) throw new Error("APP_ENCRYPTION_KEY 32 baytlık base64 bir değer olmalıdır.");
  return k;
}
export function encrypt(s: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv), d = Buffer.concat([c.update(s, "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), d.toString("base64")].join(".");
}
export function decrypt(s: string) {
  const [v, iv, tag, d] = s.split(".");
  if (v !== "v1") throw new Error("Bilinmeyen şifre biçimi");
  const c = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64")); c.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([c.update(Buffer.from(d, "base64")), c.final()]).toString("utf8");
}
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
/** IP gibi tahmin edilebilir değerler için anahtarlı özet. */
export const mac = (s: string) => createHmac("sha256", key()).update(s).digest("hex").slice(0, 40);
export const token = () => randomBytes(32).toString("base64url");
export const same = (a: string, b: string) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
