import { EkranOyun } from "@/components/okuloncesi/ekran-oyun"; import { profil } from "@/lib/okuloncesi/sunucu"; import { requireOo } from "@/lib/auth";
export const metadata = { title: "Ekran oyunları" };
export default async function Page() { const u = await requireOo(); return <EkranOyun yas={(await profil(u.id)).yas} />; }
