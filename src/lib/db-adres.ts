/** Supabase'in doğrudan adresi (db.PROJE.supabase.co) yalnızca IPv6'dır; Vercel IPv4 kullandığından oradan ulaşılamaz.
 *  Doğrudan adres girilmişse aynı parolayla Transaction pooler'a çevrilir. Proje başka bölgedeyse SUPABASE_POOLER_HOST verin. */
export function dbUrl(url: string, onVercel: boolean, pooler = "aws-0-eu-west-1.pooler.supabase.com"): string {
  const m = onVercel && url.match(/^(postgres(?:ql)?:\/\/)postgres:(.*)@db\.([a-z0-9]+)\.supabase\.co(?::\d+)?(\/.*)?$/s);
  return m ? `${m[1]}postgres.${m[3]}:${m[2]}@${pooler}:6543${m[4] ?? "/postgres"}` : url;
}
export const needsSsl = (url: string) => /@[^@/]*\.supabase\.(co|com)(:|\/|$)/.test(url);
