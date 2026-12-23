import Link from "next/link";
import { AuthShell } from "@/components/giris-kabugu";
import { Google, Signup } from "@/components/giris-formlari";
import { googleOn } from "@/lib/supabase/saglayici";
export const metadata = { title: "Ücretsiz hesap aç", alternates: { canonical: "/kayit" } };
export default async function Page() { return <AuthShell title="Öğretmen hesabınızı açın" sub="Kart bilgisi istemiyoruz." foot={<>Hesabınız var mı? <Link href="/giris" className="font-medium text-pine underline underline-offset-2">Giriş yapın</Link></>}><Google on={await googleOn()} label="Google ile kayıt ol" /><Signup /></AuthShell>; }
