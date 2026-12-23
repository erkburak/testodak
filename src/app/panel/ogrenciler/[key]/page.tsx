import { Download } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { btn } from "@/components/btn";
import { Bars, groupRows, Trend } from "@/components/grafik";
import { PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { who, yuzde } from "@/lib/rapor/hesap";
import { loadStudent } from "@/lib/rapor/veri";
import { ISTANBUL } from "@/lib/soru";
import { DeleteStudent } from "./sil";
export const metadata = { title: "Öğrenci" };
export default async function Page({ params }: { params: Promise<{ key: string }> }) {
  const u = await requireUser(), { key } = await params, s = await loadStudent(u.id, key).catch((e) => { if (e instanceof AppError && e.status === 404) notFound(); throw e; }), ok = s.rows.filter((r) => r.pct !== null), name = who(s);
  return <><p className="mb-2 text-sm"><Link href="/panel/ogrenciler" className="text-soft hover:text-ink">← Öğrenciler</Link></p><PageHead title={name} action={<>{u.limits.rapor && <a href={`/api/ogrenciler/${key}`} className={btn()}><Download className="size-4" />Gelişim raporu (PDF)</a>}<DeleteStudent k={key} name={name} n={s.n} /></>}>{[s.cls, s.name && s.no && `No ${s.no}`].filter(Boolean).join(", ")}</PageHead>
    <dl className="kart grid grid-cols-2 gap-y-5 p-5 sm:grid-cols-4">{[["Sınav", s.rows.length], ["Ortalama", yuzde(s.avg === null ? null : Math.round(s.avg))], ["İlk sınav", yuzde(ok[0]?.pct ?? null)], ["Son sınav", yuzde(ok.at(-1)?.pct ?? null)]].map(([a, b]) => <div key={a}><dt className="text-sm text-soft">{a}</dt><dd className="font-head text-3xl font-semibold">{b}</dd></div>)}</dl>
    <div className="mt-6 grid gap-6 lg:grid-cols-2"><section className="kart p-5"><h2 className="mb-2 text-lg font-semibold">Zaman içindeki başarı</h2>{ok.length > 1 ? <Trend rows={ok.map((r) => ({ title: r.title, at: r.at, pct: r.pct! }))} /> : <p className="text-[15px] text-soft">Gelişimi görmek için en az iki puanlanmış sınav gerekir.</p>}</section><section className="kart p-5"><h2 className="mb-4 text-lg font-semibold">Konu başarısı</h2><Bars rows={groupRows(s.topics)} limit={6} /></section>{s.objectives.length > 0 && <section className="kart p-5 lg:col-span-2"><h2 className="mb-4 text-lg font-semibold">Kazanım başarısı</h2><Bars rows={groupRows(s.objectives)} limit={8} /></section>}</div>
    <section className="kart mt-6 overflow-hidden"><h2 className="px-5 pt-5 pb-2 text-lg font-semibold">Sınavlar</h2><div className="overflow-x-auto"><table className="tablo"><thead><tr><th>Sınav</th><th>Tarih</th><th>Doğru / Yanlış / Boş</th><th>Başarı</th></tr></thead><tbody>{[...s.rows].reverse().map((r) => <tr key={r.id}><td><Link href={`/panel/raporlar/${r.src}-${r.source}`} className="font-medium text-pine2 underline-offset-4 hover:underline">{r.title}</Link><span className="block text-faint">{r.src === "online" ? "Online" : "Optik"}</span></td><td className="whitespace-nowrap">{ISTANBUL(r.at, { day: "numeric", month: "long", year: "numeric" })}</td><td className="tabular-nums">{r.correct} / {r.wrong} / {r.blank}</td><td className="font-semibold">{r.pct === null ? <span className="font-normal text-sun">{r.pending} cevap bekliyor</span> : yuzde(r.pct)}</td></tr>)}</tbody></table></div></section></>;
}
