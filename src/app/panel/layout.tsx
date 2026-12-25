import "katex/dist/katex.min.css";
import { BarChart3, CreditCard, Database, FileText, Gauge, LayoutDashboard, MonitorPlay, NotebookText, Scissors, PenSquare, Settings, ShieldCheck, Sparkles, Users, Wifi } from "lucide-react";
import { redirect } from "next/navigation";
import { SubjectsProvider } from "@/components/mufredat";
import { Shell, type Nav } from "@/components/kabuk";
import { OoKabuk } from "@/components/okuloncesi/kabuk";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
export const metadata = { title: { default: "Öğretmen paneli", template: "%s | Testodak" }, robots: { index: false, follow: false } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await requireUser(); if (!u.onboarded) redirect("/hos-geldin"); if (u.tur === "okul_oncesi") return <OoKabuk u={u}>{children}</OoKabuk>;
  const [subjects, notes] = await withUser(u.id, async (tx) => [await tx`select s.grade, s.name from subjects s join curriculum_versions v on v.id = s.version_id and v.active order by s.grade, s.position`, await tx`select id, title, body, href, created_at, read_at is not null as read from notifications order by created_at desc limit 8`]);
  const nav: Nav[] = [{ href: "/panel", label: "Genel Bakış", icon: <LayoutDashboard /> }, { href: "/panel/soru-kirp", label: "Sınav Kağıdı Hazırla", icon: <Scissors /> }, { href: "/panel/ders-notu", label: "Ders Notu Hazırla", icon: <NotebookText /> }, { href: "/panel/ai-sinav", label: "AI Sınav Oluştur", icon: <Sparkles /> }, { href: "/panel/sinav-olustur", label: "Sınav Oluştur", icon: <PenSquare /> }, { href: "/panel/sinavlar", label: "Sınavlarım", icon: <FileText /> }, { href: "/panel/soru-bankasi", label: "Soru Bankam", icon: <Database /> },
    { href: "online", label: "Online Sınav Yap", icon: <MonitorPlay />, sep: true, grup: [{ href: "/panel/online-sinavlar", label: "Online Sınavlar", icon: <Wifi /> }, { href: "/panel/optik-okuyucu", label: "Optik Okuyucu", icon: <Gauge /> }, { href: "/panel/ogrenciler", label: "Öğrenciler", icon: <Users /> }, { href: "/panel/raporlar", label: "Raporlar", icon: <BarChart3 /> }] },
    { href: "/panel/abonelik", label: "Aboneliğim", icon: <CreditCard />, sep: true }, { href: "/panel/hesap", label: "Hesap Ayarları", icon: <Settings /> }, ...(u.role === "yonetici" ? [{ href: "/yonetim", label: "Yönetim paneli", icon: <ShieldCheck /> }] : [])];
  return <SubjectsProvider value={subjects.map((s) => ({ grade: s.grade, name: s.name }))}><Shell nav={nav} name={u.name} email={u.email} ai={{ left: u.aiLeft, quota: u.aiQuota }} notes={notes.map((n) => ({ ...n, created_at: String(n.created_at.toISOString()) })) as never}>{children}</Shell></SubjectsProvider>;
}
