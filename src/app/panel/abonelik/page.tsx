import { PlanCards } from "@/components/planlar";
import { Badge, Note, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { getPlans } from "@/lib/planlar";
import { ISTANBUL } from "@/lib/soru";
export const metadata = { title: "Aboneliğim" };
const S: Record<string, string> = { bekliyor: "Bekliyor", basarili: "Başarılı", basarisiz: "Başarısız", iade: "İade edildi" };
export default async function Page() {
  const u = await requireUser(), plans = await getPlans(), d = await withUser(u.id, async (tx) => ({ s: (await tx`select period_end from subscriptions where status = 'aktif'`)[0], p: await tx`select id, kind, amount::float8, status, created_at from payments order by created_at desc limit 50` }));
  return <><PageHead title="Aboneliğim">Şu anki planınız: <strong className="text-ink">{u.planName}</strong>{d.s?.period_end ? `, ${ISTANBUL(d.s.period_end, { day: "numeric", month: "long", year: "numeric" })} tarihine kadar` : ""}</PageHead><Note className="mb-5">Ücretli planlar için çevrim içi ödeme henüz açılmadı. Açıldığında bu sayfadan geçiş yapabileceksiniz.</Note>
    <PlanCards plans={plans} current={u.plan} foot={(p) => p.code === u.plan ? <Badge t="iyi">Kullandığınız plan</Badge> : <p className="text-sm text-faint">{p.code === "ucretsiz" ? "" : "Yakında satın alınabilir"}</p>} />
    <section className="kart mt-6 p-5"><h2 className="text-lg font-semibold">Ödeme geçmişi</h2>{d.p.length ? <table className="tablo mt-2"><tbody>{d.p.map((x) => <tr key={x.id}><td>{ISTANBUL(x.created_at)}</td><td>{x.kind === "kredi" ? "Ek kredi" : "Abonelik"}</td><td>{x.amount.toLocaleString("tr-TR", { style: "currency", currency: "TRY" })}</td><td>{S[x.status]}</td></tr>)}</tbody></table> : <p className="mt-1 text-soft">Henüz ödemeniz yok.</p>}</section></>;
}
