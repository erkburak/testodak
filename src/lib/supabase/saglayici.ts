import "server-only";
let son: { acik: boolean; an: number } | null = null;
/** Supabase'de Google girişinin açık olup olmadığını sorar; açılınca düğme hemen görünür. Yalnızca "açık" yanıtı 5 dakika saklanır; yanıt alınamazsa bilinen son durum, o da yoksa açık sayılır. */
export async function googleOn(): Promise<boolean> {
  if (son?.acik && Date.now() - son.an < 300_000) return true;
  for (let i = 0; i < 2; i++) try { const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! }, cache: "no-store", signal: AbortSignal.timeout(2500) }); if (!r.ok) continue; son = { acik: !!(await r.json()).external?.google, an: Date.now() }; return son.acik; } catch {}
  return son?.acik ?? true;
}
