// Var olan bir hesabı yönetici yapar: npm run yonetici -- eposta@ornek.com
import { config } from "dotenv"; import postgres from "postgres";
config({ path: [".env.local", ".env"], quiet: true });
const e = process.argv[2]; if (!e?.includes("@")) { console.error("Kullanım: npm run yonetici -- eposta@ornek.com"); process.exit(1); }
const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false });
const r = await sql`update public.profiles set role = 'yonetici' where lower(email) = lower(${e}) returning id`; if (r.length) await sql`insert into public.activity_logs (user_id, category, action) values (${r[0].id}, 'guvenlik', 'yönetici yetkisi verildi')`;
console.log(r.length ? "Hesap yönetici yapıldı." : "Bu e-postayla kayıtlı hesap yok. Önce siteden kayıt olun."); await sql.end(); process.exit(r.length ? 0 : 1);
