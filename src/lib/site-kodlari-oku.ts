import "server-only";
import { unstable_cache } from "next/cache";
import { sql } from "./db";
import { kodCoz, type SiteKodu } from "./site-kodlari";
export const KOD_ETIKET = "site-kodlari";
export const kodListesi = async (): Promise<SiteKodu[]> => { const [r] = await sql`select value from system_settings where key = 'kodlar'`; return r?.value?.liste ?? []; };
const onbellek = unstable_cache(kodListesi, [KOD_ETIKET, "2"], { tags: [KOD_ETIKET], revalidate: 60 });
/** Derlemede veritabanına gidilmez: yavaş bağlantı bütün yayını düşürüyordu. Sayfalar yayından sonra en geç bir dakikada kodlarla yenilenir. */
const derlemede = unstable_cache(async () => [] as SiteKodu[], [KOD_ETIKET, "derleme"], { tags: [KOD_ETIKET], revalidate: 60 });
/** Sitede çalışacak, açık kodlar. Okunamazsa site kodsuz açılır. */
export const siteKodlari = async () => (await (process.env.NEXT_PHASE === "phase-production-build" ? derlemede : onbellek)().catch((e) => { console.error("Site kodları okunamadı", e); return [] as SiteKodu[]; })).filter((k) => k.acik).map((k) => { const { scripts, metalar } = kodCoz(k.kod); return { id: k.id, yer: k.yer, izin: k.izin, scripts, metalar }; });
