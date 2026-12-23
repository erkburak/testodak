import { redirect } from "next/navigation";
import { AuthShell } from "@/components/giris-kabugu";
import { Reset } from "@/components/giris-formlari";
import { currentUser } from "@/lib/auth";
export const metadata = { title: "Yeni şifre", robots: { index: false } };
export default async function Page() { if (!(await currentUser())) redirect("/giris?hata=1"); return <AuthShell title="Yeni şifrenizi belirleyin"><Reset /></AuthShell>; }
