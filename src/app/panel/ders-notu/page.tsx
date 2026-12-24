import { NotebookText } from "lucide-react";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { SABLONLAR } from "@/lib/not/model";
import { ISTANBUL } from "@/lib/soru";
import { NotIslemleri } from "./islemler";
import { YeniNot } from "./yeni";
export const metadata = { title: "Ders Notu Hazırla" };
export default async function Page() {
  const u = await requireUser(), [l, [t]] = await withUser(u.id, (tx) => Promise.all([tx`select id, title, grade, subject, topic, doc->'tasarim'->>'sablon' as sablon, updated_at from lesson_notes order by updated_at desc limit 300`, tx`select institution_name from teacher_settings`]));
  return <YeniNot uid={u.id} kurum={(t?.institution_name as string | null) ?? ""} ogretmen={u.name}>{l.length > 0 && <section className="mt-10"><h2 className="mb-3 text-xl font-semibold">Ders notlarım</h2><ul className="kart divide-y divide-line p-2">{l.map((n) => <li key={n.id} className="flex items-center gap-1"><Link href={`/panel/ders-notu/${n.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-3 hover:bg-paper"><NotebookText className="size-5 shrink-0 text-pine" /><span className="min-w-0"><span className="block truncate font-medium">{n.title}</span><span className="text-sm text-faint">{[n.grade && `${n.grade}. sınıf`, n.subject, n.topic, SABLONLAR.find((s) => s.kod === n.sablon)?.ad, ISTANBUL(n.updated_at)].filter(Boolean).join(", ")}</span></span></Link><NotIslemleri id={n.id} /></li>)}</ul></section>}</YeniNot>;
}
