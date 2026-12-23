import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
/** Yayın denetimi: yalnızca sabit durum metinleri döner; adres, parola ya da hata ayrıntısı vermez. */
const WHY: Record<string, string> = { "28P01": "Parola yanlış", ECONNREFUSED: "Sunucu bağlantıyı reddetti", ENOTFOUND: "Sunucu adresi bulunamadı", ENETUNREACH: "Sunucuya ağdan ulaşılamıyor (IPv6)", EHOSTUNREACH: "Sunucuya ağdan ulaşılamıyor", CONNECT_TIMEOUT: "Bağlantı zaman aşımına uğradı", XX000: "Havuz kullanıcıyı tanımadı", "42P01": "Tablolar kurulmamış" };
export async function GET() {
  const url = process.env.DATABASE_URL ?? "", missing = ["DATABASE_URL", "APP_ENCRYPTION_KEY", "CRON_SECRET", "NEXT_PUBLIC_SITE_URL", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"].filter((k) => !process.env[k]); let db = "tamam";
  try { const { sql } = await import("@/lib/db"); await sql`select 1 from plans limit 1`; } catch (e) { const c = (e as { code?: string }).code ?? ""; db = !url ? "DATABASE_URL tanımlı değil" : /@db\.[a-z0-9]+\.supabase\.co/.test(url) ? "Doğrudan adres girilmiş; Transaction pooler adresi (6543) gerekli" : WHY[c] ?? "Bağlanılamadı"; console.error("saglik:", c, (e as Error).message); }
  return NextResponse.json({ veritabani: db, eksik: missing }, { status: db === "tamam" && !missing.length ? 200 : 503, headers: { "cache-control": "no-store" } });
}
