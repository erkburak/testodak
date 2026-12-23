import "server-only";
/** Supabase'de Google girişinin açık olup olmadığını sorar; açılınca düğme kendiliğinden görünür. */
export async function googleOn(): Promise<boolean> { try { const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! }, next: { revalidate: 300 }, signal: AbortSignal.timeout(3000) }); return !!(await r.json()).external?.google; } catch { return false; } }
