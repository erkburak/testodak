import "server-only";
import { dbUrl, needsSsl } from "./db-adres";
import postgres, { type Sql, type TransactionSql } from "postgres";
const url = dbUrl(process.env.DATABASE_URL?.trim() ?? "", !!process.env.VERCEL, process.env.SUPABASE_POOLER_HOST || undefined);
const g = globalThis as unknown as { __sql?: Sql };
/** Sistem bağlantısı: RLS'yi aşar. Yalnızca yetkisi önceden doğrulanmış sunucu işlemlerinde kullanın. */
export const sql: Sql = (g.__sql ??= postgres(url, { max: 5, ...(needsSsl(url) ? { ssl: "require" as const } : {}), prepare: false, idle_timeout: 20, connect_timeout: 10, onnotice() {} }));
export type Tx = TransactionSql;
/** Sorguları öğretmenin kimliğiyle çalıştırır; RLS politikaları veritabanında uygulanır. */
export function withUser<T>(userId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return sql.begin(async (tx) => {
    await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: userId, role: "authenticated" })}, true), set_config('role', 'authenticated', true)`;
    return fn(tx);
  }) as Promise<T>;
}
export const json = (v: unknown) => sql.json(v as never);
