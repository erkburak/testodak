import Link from "next/link";
import { AuthShell } from "@/components/giris-kabugu";
import { Kayit } from "@/components/giris-formlari";
import { HeadKodu } from "@/components/head-kodu";
import { headKodu } from "@/lib/head-oku";
import { googleOn } from "@/lib/supabase/saglayici";
export const metadata = { title: "Ücretsiz hesap aç", alternates: { canonical: "/kayit" } };
export default async function Page({ searchParams }: { searchParams: Promise<{ tur?: string }> }) { const { tur } = await searchParams; return <AuthShell title="Öğretmen hesabınızı açın" sub="Kart bilgisi istemiyoruz." foot={<>Hesabınız var mı? <Link href="/giris" className="font-medium text-pine underline underline-offset-2">Giriş yapın</Link></>}><Kayit google={await googleOn()} oo={tur === "okul-oncesi"} /><HeadKodu scripts={(await headKodu()).scripts} /></AuthShell>; }
