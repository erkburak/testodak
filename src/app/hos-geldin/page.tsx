import { HeadKodu } from "@/components/head-kodu";
import { Brand } from "@/components/marka";
import { Overlays } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { headKodu } from "@/lib/head-oku";
import { Onboard } from "./form";
export const metadata = { title: "Hoş geldiniz", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ tur?: string }> }) { const u = await requireUser(), { tur } = await searchParams; return <main className="mx-auto max-w-2xl px-5 py-6"><Brand href="/panel" /><div className="py-10"><h1 className="text-3xl font-semibold">Hoş geldiniz{u.name ? `, ${u.name.split(" ")[0]}` : ""}</h1><p className="mt-2 mb-7 text-soft">Panelinizi size göre açacağız. Yalnızca ilk soru zorunlu, diğerlerini boş bırakabilirsiniz.</p><Onboard ad={u.name} oo={u.tur === "okul_oncesi" || tur === "okul-oncesi"} /></div><Overlays /><HeadKodu scripts={(await headKodu()).scripts} /></main>; }
