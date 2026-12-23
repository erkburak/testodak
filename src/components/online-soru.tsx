"use client";
import clsx from "clsx";
import { Check, X } from "lucide-react";
import { chartSvg } from "@/lib/chart";
import { choices, pairs, type OnlineQ, type StudentQ } from "@/lib/online-tip";
import { Rich } from "./soru";
type Body = Pick<StudentQ, "body" | "images" | "tablo" | "grafik">;
/** Sorunun metni ve görselleri. Görseldeki eski soru numarası, sıra karışmasın diye örtülür. */
export function QuestionBody({ q, n, src }: { q: Body; n: number; src: (i: number) => string }) {
  return <div className="space-y-3 text-[17px] leading-relaxed">
    {q.images.map((m) => <div key={m.i} className="relative" style={{ maxWidth: Math.min(720, m.w * 0.5) }}><img src={src(m.i)} width={m.w} height={m.h} alt={`${n}. sorunun görseli`} className="h-auto w-full" />{m.num && <span aria-hidden className="absolute bg-white" style={{ left: `${m.num.x * 100}%`, top: `${m.num.y * 100}%`, width: `${m.num.w * 100}%`, height: `${m.num.h * 100}%` }} />}</div>)}
    {q.body && <div><Rich text={q.body} /></div>}
    {q.tablo && <div className="overflow-x-auto"><table className="border-collapse text-[15px]"><tbody>{q.tablo.map((r, i) => <tr key={i}>{r.map((c, k) => i ? <td key={k} className="border border-line2 px-3 py-1.5 text-center"><Rich text={c} /></td> : <th key={k} className="border border-line2 bg-paper px-3 py-1.5"><Rich text={c} /></th>)}</tr>)}</tbody></table></div>}
    {q.grafik && <div className="max-w-md [&_svg]:h-auto [&_svg]:w-full" role="img" aria-label={`Grafik: ${q.grafik.baslik}. ${q.grafik.etiketler.map((e, i) => `${e}: ${q.grafik!.degerler[i]}`).join(", ")}`} dangerouslySetInnerHTML={{ __html: chartSvg(q.grafik) }} />}
  </div>;
}
type RQ = Pick<OnlineQ, "type" | "body" | "options" | "answer" | "explanation" | "extra" | "use_image" | "images">;
/** Öğrencinin cevabını doğru cevapla birlikte gösterir. */
export function AnswerReview({ q, n, answer, src, grade = null, label = "Öğrencinin cevabı" }: { q: RQ; n: number; answer: string | null; src: (i: number) => string; grade?: number | null; label?: string }) {
  const p = pairs(answer), body = { body: q.use_image ? "" : q.body, images: q.images, ...(q.use_image ? {} : { tablo: q.extra.tablo, grafik: q.extra.grafik }) };
  return <div className="space-y-3"><QuestionBody q={body} n={n} src={src} />
    {q.type === "coktan_secmeli" ? <ul className="space-y-1.5">{choices(q as OnlineQ, grade).map((l) => { const ok = l === q.answer, mine = l === answer; return <li key={l} className={clsx("flex items-start gap-2.5 rounded-lg px-2 py-1", ok ? "bg-mint" : mine && "bg-blush")}><span className={clsx("grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold", ok ? "border-pine bg-pine text-white" : mine ? "border-rose bg-rose text-white" : "border-line2 text-soft")}>{l}</span>{!q.use_image && <Rich text={q.options.find((o) => o.label === l)?.body ?? ""} />}<span className="ml-auto text-sm text-soft">{[ok && "Doğru cevap", mine && "İşaretlenen"].filter(Boolean).join(", ")}</span></li>; })}</ul>
      : q.type === "eslestirme" && q.extra.eslestirme?.length ? <ul className="space-y-1.5">{q.extra.eslestirme.map((e, i) => { const ok = p[i] === e.sag; return <li key={i} className="flex flex-wrap items-center gap-x-2">{ok ? <Check className="size-4 text-pine" aria-label="Doğru" /> : <X className="size-4 text-rose" aria-label="Yanlış" />}<Rich text={e.sol} /><span className="text-faint">eşi</span>{p[i] ? <Rich text={p[i]!} /> : <span className="text-soft">boş</span>}{!ok && <span className="text-soft">(doğrusu: <Rich text={e.sag} />)</span>}</li>; })}</ul>
      : <dl className="space-y-2 text-[15px]"><div><dt className="text-sm text-soft">{label}</dt><dd className="rounded-lg bg-paper px-3 py-2 whitespace-pre-wrap">{answer?.trim() || "Boş bırakıldı"}</dd></div>{q.answer && <div><dt className="text-sm text-soft">{q.type === "acik_uclu" ? "Beklenen yanıt" : "Doğru cevap"}</dt><dd className="rounded-lg bg-mint px-3 py-2"><Rich text={q.answer} /></dd></div>}</dl>}
    {q.explanation && <details className="rounded-lg bg-paper px-3 py-2 text-sm"><summary className="font-medium text-soft">Çözüm</summary><p className="mt-1.5"><Rich text={q.explanation} /></p></details>}</div>;
}
