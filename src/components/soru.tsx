"use client";
import clsx from "clsx";
import katex from "katex";
import { Fragment, useMemo } from "react";
import { chartSvg } from "@/lib/chart";
import { img } from "@/lib/istemci";
import { parseMarkup } from "@/lib/markup";
import type { Question } from "@/lib/soru";
export function Rich({ text, className }: { text: string; className?: string }) {
  const t = useMemo(() => parseMarkup(text).map((k) => (k.t === "math" ? { ...k, html: katex.renderToString(k.v, { throwOnError: false, errorColor: "#cf3f59", strict: false, trust: false, output: "html", maxSize: 20, maxExpand: 200 }) } : k)), [text]);
  return <span className={clsx("soru-metin break-words", className)}>{t.map((k, i) => k.t === "br" ? <br key={i} /> : "html" in k ? <span key={i} dangerouslySetInnerHTML={{ __html: k.html }} /> : k.t === "text" ? k.b ? <strong key={i}>{k.v}</strong> : <Fragment key={i}>{k.v}</Fragment> : null)}</span>;
}
type Q = Pick<Question, "type" | "body" | "options" | "answer" | "extra"> & Partial<Pick<Question, "images" | "use_image" | "explanation">>;
export function QuestionView({ q, showAnswer = true, explain }: { q: Q; showAnswer?: boolean; explain?: boolean }) {
  const im = q.images ?? [], main = q.use_image ? im.filter((i) => i.kind !== "ek") : im.filter((i) => i.kind !== "orijinal");
  return <div className="space-y-3 text-[15px]">
    {main.map((i) => <img key={i.path} src={img(i.path)} width={i.width} height={i.height} alt={i.kind === "ortak" ? "Ortak metin ya da şekil" : "Soru görseli"} loading="lazy" className="h-auto max-w-full rounded-lg border border-line bg-white" style={{ width: Math.min(560, i.width * 0.42) }} />)}
    {!q.use_image && <><div><Rich text={q.body || "(Metin yok)"} /></div>
      {q.extra.tablo && <div className="overflow-x-auto"><table className="border-collapse text-sm">{q.extra.tablo.map((r, i) => <tbody key={i}><tr>{r.map((c, k) => i ? <td key={k} className="border border-line2 px-3 py-1.5 text-center"><Rich text={c} /></td> : <th key={k} className="border border-line2 bg-paper px-3 py-1.5"><Rich text={c} /></th>)}</tr></tbody>)}</table></div>}
      {q.extra.grafik && <div className="max-w-sm [&_svg]:h-auto [&_svg]:w-full" role="img" aria-label={`Grafik: ${q.extra.grafik.baslik}`} dangerouslySetInnerHTML={{ __html: chartSvg(q.extra.grafik) }} />}
      {q.type === "eslestirme" && q.extra.eslestirme && <ul className="space-y-1">{q.extra.eslestirme.map((e, i) => <li key={i} className="flex flex-wrap gap-2"><Rich text={e.sol} /><span className="text-faint">eşi</span><Rich text={e.sag} /></li>)}</ul>}
      {q.options.length > 0 && <ol className="space-y-1.5">{q.options.map((o) => { const ok = showAnswer && o.label === q.answer; return <li key={o.label} className="flex items-start gap-2.5"><span className={clsx("mt-px grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold", ok ? "border-pine bg-pine text-white" : "border-line2 text-soft")}>{o.label}</span><Rich text={o.body} className="pt-0.5" />{ok && <span className="sr-only">(doğru cevap)</span>}</li>; })}</ol>}</>}
    {showAnswer && (q.use_image || q.type !== "coktan_secmeli") && q.type !== "eslestirme" && <p className="text-sm text-soft">Cevap: <strong className="text-ink">{q.answer ? <Rich text={q.answer} /> : "belirtilmedi"}</strong></p>}
    {explain && q.explanation && <details className="rounded-lg bg-paper px-3 py-2 text-sm"><summary className="font-medium text-soft">Çözüm</summary><p className="mt-1.5"><Rich text={q.explanation} /></p></details>}
  </div>;
}
