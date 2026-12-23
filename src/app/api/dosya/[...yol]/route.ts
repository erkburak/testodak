import { AppError, api } from "@/lib/api";
import { signFile } from "@/lib/storage";
export const GET = api(async (_r, { params, user, token }) => {
  const p = (params.yol as unknown as string[]).map(decodeURIComponent).join("/");
  if (!p.startsWith(user.id + "/") || p.includes("..")) throw new AppError("Dosya bulunamadı.", 404);
  return new Response(null, { status: 302, headers: { location: await signFile(token, p), "cache-control": "private, max-age=3000" } });
});
