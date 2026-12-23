"use client";
import { useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "./supabase/browser";
export async function call<T = Record<string, unknown>>(url: string, method = "GET", body?: unknown): Promise<T> {
  let r: Response; try { r = await fetch(url, { method, headers: body === undefined ? undefined : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }); } catch { throw new Error("Bağlantı kurulamadı. İnternetinizi kontrol edin."); }
  const j = await r.json().catch(() => null); if (r.status === 401 && typeof location !== "undefined") location.href = `/giris?devam=${encodeURIComponent(location.pathname)}`;
  if (!r.ok) throw new Error(j?.hata ?? "İşlem tamamlanamadı. Tekrar deneyin."); return j as T;
}
const EXT: Record<string, string> = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
/** Dosyayı doğrudan kullanıcının özel depo klasörüne yükler. */
export async function upload(f: File, o: { images?: boolean; maxMb?: number } = {}): Promise<string> {
  const ext = EXT[f.type]; if (!ext || (o.images && ext === "pdf")) throw new Error(o.images ? "JPG, PNG ya da WEBP seçin." : "PDF, JPG, PNG ya da WEBP seçin."); const mb = o.maxMb ?? 25; if (f.size > mb * 1048576) throw new Error(`Dosya en fazla ${mb} MB olabilir.`);
  const s = supabaseBrowser(), { data: { session } } = await s.auth.getSession(); if (!session) throw new Error("Oturumunuz sona ermiş. Yeniden giriş yapın.");
  const path = `${session.user.id}/yukleme/${crypto.randomUUID()}.${ext}`, { error } = await s.storage.from("dosyalar").upload(path, f, { contentType: f.type }); if (error) throw new Error("Dosya yüklenemedi. Bağlantınızı kontrol edip tekrar deneyin."); return path;
}
export interface JobState { id: string; status: "bekliyor" | "isleniyor" | "tamamlandi" | "basarisiz" | "mudahale"; progress: number; message: string; error: string | null; result: Record<string, never> | null }
export const JOB = { bekliyor: "Bekliyor", isleniyor: "İşleniyor", tamamlandi: "Tamamlandı", basarisiz: "Başarısız", mudahale: "Kontrol gerekiyor" } as const;
export const isOpen = (s?: string) => s === "bekliyor" || s === "isleniyor";
export function useJob(id: string | null, onDone?: (j: JobState) => void) {
  const [job, setJob] = useState<JobState | null>(null), cb = useRef(onDone); useEffect(() => { cb.current = onDone; });
  useEffect(() => { if (!id) { setJob(null); return; } let on = true, t: ReturnType<typeof setTimeout>, wait = 900;
    const tick = async () => { try { const j = await call<JobState>(`/api/isler/${id}`); if (!on) return; setJob(j); if (!isOpen(j.status)) { cb.current?.(j); return; } } catch { /* geçici ağ hatasında yoklama sürer */ } wait = Math.min(4000, wait * 1.15); if (on) t = setTimeout(tick, wait); };
    void tick(); return () => { on = false; clearTimeout(t); }; }, [id]);
  return job;
}
export const img = (p: string) => `/api/dosya/${p}`;
export const msg = (e: unknown) => (e instanceof Error ? e.message : "Beklenmeyen hata.");
