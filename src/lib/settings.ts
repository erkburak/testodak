import "server-only";
import { sql } from "./db";
export interface Settings { uyari: { gunluk_maliyet_usd: number; kullanici_gunluk_istek: number } }
export async function setting<K extends keyof Settings>(k: K): Promise<Settings[K]> { const [r] = await sql`select value from system_settings where key = ${k}`; return r.value; }
