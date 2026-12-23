// supabase/migrations altındaki dosyaları sırayla, birer kez uygular.
import { config } from "dotenv"; import fs from "node:fs"; import path from "node:path"; import postgres from "postgres";
config({ path: [".env.local", ".env"], quiet: true });
if (!process.env.DATABASE_URL) { console.error("DATABASE_URL tanımlı değil."); process.exit(1); }
const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice() {} });
try {
  await sql`create schema if not exists testodak_ic`;
  await sql`create table if not exists testodak_ic.migrations (name text primary key, applied_at timestamptz not null default now())`;
  const done = new Set((await sql`select name from testodak_ic.migrations`).map((r) => r.name));
  const dir = "supabase/migrations";
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
    if (done.has(f)) continue;
    await sql.begin(async (tx) => { await tx.unsafe(fs.readFileSync(path.join(dir, f), "utf8")); await tx`insert into testodak_ic.migrations (name) values (${f})`; });
    console.log("uygulandı:", f);
  }
  console.log("Veritabanı güncel.");
} catch (e) { console.error("Hata:", e.message, e.where ?? ""); process.exitCode = 1; } finally { await sql.end(); }
