import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
export async function proxy(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const s = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: { getAll: () => req.cookies.getAll(), setAll(list) { for (const c of list) req.cookies.set(c.name, c.value); res = NextResponse.next({ request: req }); for (const c of list) res.cookies.set(c.name, c.value, c.options); } },
  });
  const { data: { user } } = await s.auth.getUser();
  const p = req.nextUrl.pathname, go = (to: string) => { const r = NextResponse.redirect(new URL(to, req.url)); for (const c of res.cookies.getAll()) r.cookies.set(c); return r; };
  if (!user && /^\/(panel|anaokulu|yonetim|hos-geldin)/.test(p)) return go(`/giris?devam=${encodeURIComponent(p)}`);
  if (user && /^\/(giris|kayit)$/.test(p)) return go("/panel");
  return res;
}
export const config = { matcher: ["/panel/:path*", "/anaokulu/:path*", "/yonetim/:path*", "/hos-geldin", "/giris", "/kayit", "/api/((?!cron|katil|misafir$).*)"] };
