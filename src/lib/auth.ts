import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { sql } from "./db";
import { supabaseServer } from "./supabase/server";
export interface PlanLimits { maks_sinav: number; maks_pdf_sayfa: number; kitapcik: boolean; filigransiz: boolean; online?: boolean; optik?: boolean; rapor?: boolean }
export interface CurrentUser { id: string; email: string; name: string; role: "ogretmen" | "yonetici"; status: string; onboarded: boolean; plan: string; planName: string; limits: PlanLimits; /** Bu dönem kalan yapay zekâ sorusu */ aiLeft: number; aiQuota: number }
export const currentUser = cache(async (): Promise<CurrentUser | null> => {
  const { data: { user } } = await (await supabaseServer()).auth.getUser();
  if (!user) return null;
  // Dönem bittiyse aylık yapay zekâ sorusu hakkını yeniler.
  await sql`select credit_refresh(${user.id})`;
  const [r] = await sql`select p.id, p.email, p.full_name as name, p.role, p.status, p.onboarded_at is not null as onboarded, pl.code as plan, pl.name as "planName", pl.limits, (b.plan_credits + b.extra_credits)::int as "aiLeft", coalesce(pl.monthly_credits, 0) as "aiQuota"
    from profiles p join credit_balances b on b.user_id = p.id left join subscriptions s on s.user_id = p.id and s.status = 'aktif' left join plans pl on pl.code = coalesce(s.plan_code, 'ucretsiz') where p.id = ${user.id}`;
  return (r as CurrentUser | undefined) ?? null;
});
export async function requireUser() {
  const u = await currentUser();
  if (!u) redirect("/giris");
  if (u.status !== "aktif") redirect("/hesap-askida");
  return u;
}
export async function requireAdmin() { const u = await requireUser(); if (u.role !== "yonetici") notFound(); return u; }
export async function accessToken() { return (await (await supabaseServer()).auth.getSession()).data.session?.access_token ?? ""; }
