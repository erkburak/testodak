/** Özel günlerin tarih kuralları ve İstanbul'a göre bugün */
export type Kural = { t: "gun"; ay: number; gun: number; sure?: number } | { t: "hafta"; ay: number; /** 1-5 */ kacinci: number; /** 0 pazar */ haftagunu: number; sure?: number } | { t: "tarih"; gun: string; sure?: number };
export interface OzelGun { code: string; name: string; rule: Kural; description: string; ideas: { etkinlik?: string[]; sanat?: string; oyun?: string; aile?: string }; theme: string; figure: string; active: boolean }
export const bugun = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
const iso = (y: number, a: number, g: number) => new Date(Date.UTC(y, a - 1, g)).toISOString().slice(0, 10);
export const gunEkle = (s: string, n: number) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const pazartesi = (s: string) => { const g = (new Date(`${s}T00:00:00Z`).getUTCDay() + 6) % 7; return gunEkle(s, -g); };
function yilda(k: Kural, y: number): string | null { if (k.t === "tarih") return k.gun; if (k.t === "gun") return iso(y, k.ay, k.gun); const ilk = new Date(Date.UTC(y, k.ay - 1, 1)).getUTCDay(), g = 1 + ((k.haftagunu - ilk + 7) % 7) + (k.kacinci - 1) * 7; return iso(y, k.ay, g); }
/** Bugün sürüyorsa bugünkü, değilse bir sonraki tarih aralığı */
export function siradaki(k: Kural, b: string): { bas: string; son: string } | null { for (const y of [-1, 0, 1].map((d) => +b.slice(0, 4) + d)) { const s = yilda(k, y); if (!s) continue; const son = gunEkle(s, (k.sure ?? 1) - 1); if (son >= b) return { bas: s, son }; } return null; }
export const tarih = (s: string, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" }) => new Date(`${s}T12:00:00Z`).toLocaleDateString("tr-TR", { timeZone: "UTC", ...o });
export const kalan = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
export const kalanYazi = (bas: string, b: string) => { const n = kalan(bas, b); return n < 0 ? "Sürüyor" : n === 0 ? "Bugün" : n === 1 ? "Yarın" : `${n} gün sonra`; };
