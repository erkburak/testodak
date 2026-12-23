import { Brand } from "@/components/marka";
import { Overlays } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { Onboard } from "./form";
export const metadata = { title: "Hoş geldiniz", robots: { index: false } };
export default async function Page() { const u = await requireUser(); return <main className="mx-auto max-w-2xl px-5 py-6"><Brand href="/panel" /><div className="py-10"><h1 className="text-3xl font-semibold">Hoş geldiniz{u.name ? `, ${u.name.split(" ")[0]}` : ""}</h1><p className="mt-2 mb-7 text-soft">Bu bilgiler formları sizin için hazır getirir. Şimdi geçip sonra da doldurabilirsiniz.</p><Onboard /></div><Overlays /></main>; }
