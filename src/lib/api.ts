import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { accessToken, currentUser, type CurrentUser } from "./auth";
import { mac } from "./crypto";
import { json, sql } from "./db";
import { AppError } from "./errors";
export { AppError };
type Ctx = { user: CurrentUser; params: Record<string, string>; token: string };
type Fn<C> = (req: NextRequest, ctx: C) => Promise<unknown>;
export const uuid = (s: string | undefined) => { if (!/^[0-9a-f-]{36}$/i.test(s ?? "")) throw new AppError("Kayıt bulunamadı.", 404); return s!; };
export async function body<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  let b; try { b = await req.json(); } catch { throw new AppError("İstek okunamadı."); }
  return schema.parse(b);
}
export async function limit(key: string, max: number, seconds: number, msg = "Çok sık istek gönderdiniz. Lütfen biraz bekleyin.") {
  const [r] = await sql`select rate_hit(${key}, ${max}, ${seconds}) as ok`;
  if (!r.ok) throw new AppError(msg, 429);
}
export const ipKey = (req: NextRequest) => mac((req.headers.get("x-forwarded-for") ?? "yerel").split(",")[0].trim());
export async function logEvent(category: "guvenlik" | "hata" | "yonetim" | "odeme", action: string, detail: unknown = {}, userId: string | null = null) {
  try { await sql`insert into activity_logs (user_id, category, action, detail) values (${userId}, ${category}, ${action.slice(0, 200)}, ${json(detail)})`; } catch (e) { console.error("kayıt yazılamadı", e); }
}
function sameOrigin(req: NextRequest) {
  if (["GET", "HEAD"].includes(req.method)) return true;
  const o = req.headers.get("origin");
  try { return !!o && new URL(o).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host")); } catch { return false; }
}
async function run(req: NextRequest, path: string, fn: () => Promise<unknown>, uid: () => string | null) {
  try {
    if (!sameOrigin(req)) throw new AppError("İstek kaynağı doğrulanamadı.", 403);
    const r = await fn();
    return r instanceof Response ? r : NextResponse.json(r ?? { ok: true }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof AppError) return NextResponse.json({ hata: e.message }, { status: e.status });
    if (e instanceof ZodError) return NextResponse.json({ hata: e.issues[0]?.message && !/^(Invalid|Too|Unrec|Expected)/.test(e.issues[0].message) ? e.issues[0].message : `Eksik ya da geçersiz alan: ${e.issues[0]?.path.join(".") || "istek"}` }, { status: 400 });
    console.error(path, e);
    await logEvent("hata", `${req.method} ${path}`, { mesaj: String((e as Error).message).slice(0, 500) }, uid());
    return NextResponse.json({ hata: "Beklenmeyen bir hata oluştu. Kayıt alındı, lütfen tekrar deneyin." }, { status: 500 });
  }
}
type Raw = { params: Promise<any> };
export const publicApi = (fn: Fn<{ params: Record<string, string> }>) => (req: NextRequest, c: Raw) =>
  run(req, req.nextUrl.pathname, async () => fn(req, { params: (await c.params) ?? {} }), () => null);
export const api = (fn: Fn<Ctx>, o: { admin?: boolean } = {}) => (req: NextRequest, c: Raw) => {
  let id: string | null = null;
  return run(req, req.nextUrl.pathname, async () => {
    const user = await currentUser();
    if (!user) throw new AppError("Oturumunuz sona ermiş. Yeniden giriş yapın.", 401);
    id = user.id;
    if (user.status !== "aktif") throw new AppError("Hesabınız askıya alınmış.", 403);
    if (o.admin && user.role !== "yonetici") { await logEvent("guvenlik", "yetkisiz yönetim isteği", { yol: req.nextUrl.pathname }, user.id); throw new AppError("Bu işlem için yetkiniz yok.", 403); }
    await limit(`api:${user.id}`, 240, 60);
    return fn(req, { user, params: (await c.params) ?? {}, token: await accessToken() });
  }, () => id);
};
