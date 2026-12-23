import { expect, it } from "vitest";
import { dbUrl, needsSsl } from "@/lib/db-adres";
const D = "postgresql://postgres:a%2Bb%40c@db.abcdef.supabase.co:5432/postgres";
it("Vercel'de doğrudan adres havuza çevrilir, parola aynen kalır", () => { expect(dbUrl(D, true, "h.pooler.supabase.com")).toBe("postgresql://postgres.abcdef:a%2Bb%40c@h.pooler.supabase.com:6543/postgres"); });
it("Vercel dışında, havuz adresinde ve başka sunucuda değişmez", () => { const p = "postgresql://postgres.abc:x@aws-0-eu-west-1.pooler.supabase.com:6543/postgres"; expect(dbUrl(D, false)).toBe(D); expect(dbUrl(p, true)).toBe(p); expect(dbUrl("postgres://postgres@127.0.0.1:55432/postgres", true)).toBe("postgres://postgres@127.0.0.1:55432/postgres"); });
it("Supabase bağlantısı şifreli, yerel bağlantı değil", () => { expect(needsSsl(D)).toBe(true); expect(needsSsl("postgres://postgres@127.0.0.1:55432/postgres")).toBe(false); });
