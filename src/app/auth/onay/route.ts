import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
/** E-posta bağlantıları (token_hash) ve OAuth/PKCE (code) dönüşü. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams, s = await supabaseServer(), th = q.get("token_hash"), type = q.get("type") as EmailOtpType | null, code = q.get("code"), want = q.get("devam") ?? "", next = /^\/(?![/\\])/.test(want) ? want : type === "recovery" ? "/sifre-yenile" : "/panel", base = process.env.NEXT_PUBLIC_SITE_URL ?? req.nextUrl.origin;
  const r = th && type ? await s.auth.verifyOtp({ token_hash: th, type }) : code ? await s.auth.exchangeCodeForSession(code) : { error: true }; return NextResponse.redirect(new URL(r.error ? "/giris?hata=1" : next, base));
}
