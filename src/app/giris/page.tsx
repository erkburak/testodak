import Link from "next/link";
import { AuthShell } from "@/components/giris-kabugu";
import { Google, Login } from "@/components/giris-formlari";
import { googleOn } from "@/lib/supabase/saglayici";
export const metadata = { title: "Giriş yap", description: "Testodak öğretmen hesabınıza giriş yapın.", alternates: { canonical: "/giris" } };
export default async function Page({ searchParams }: { searchParams: Promise<{ hata?: string }> }) { const s = await searchParams; return <AuthShell title="Giriş yapın" foot={<>Hesabınız yok mu? <Link href="/kayit" className="font-medium text-pine underline underline-offset-2">Ücretsiz hesap açın</Link></>}><Google on={await googleOn()} label="Google ile giriş yap" /><Login hata={!!s.hata} /></AuthShell>; }
