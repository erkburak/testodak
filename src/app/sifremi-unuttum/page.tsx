import Link from "next/link";
import { AuthShell } from "@/components/giris-kabugu";
import { Forgot } from "@/components/giris-formlari";
export const metadata = { title: "Şifremi unuttum", robots: { index: false } };
export default function Page() { return <AuthShell title="Şifrenizi sıfırlayın" sub="Hesabınızın e-posta adresini yazın, size bir bağlantı gönderelim." foot={<Link href="/giris" className="text-pine underline underline-offset-2">Giriş sayfasına dön</Link>}><Forgot /></AuthShell>; }
