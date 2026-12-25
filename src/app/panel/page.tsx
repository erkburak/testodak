import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
/** Panel doğrudan çalışma ekranıyla açılır. */
export default async function Page() { const u = await requireUser(); redirect(!u.onboarded ? "/hos-geldin" : u.tur === "okul_oncesi" ? "/anaokulu" : "/panel/soru-kirp"); }
