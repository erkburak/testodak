import { PageHead } from "@/components/ui";
import { TurDegis } from "@/components/okuloncesi/profil";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { Account } from "./form";
export const metadata = { title: "Hesap Ayarları" };
export default async function Page() { const u = await requireUser(), [t] = await withUser(u.id, (tx) => tx`select branch, grades, institution_name, logo_path from teacher_settings`); return <><PageHead title="Hesap ayarları" /><Account name={u.name} email={u.email} pro={u.limits.filigransiz} branch={t.branch ?? ""} grades={t.grades} inst={t.institution_name ?? ""} logo={t.logo_path} />{u.tur === "genel" && <div className="mt-5 max-w-3xl"><TurDegis tur="genel" /></div>}</>; }
