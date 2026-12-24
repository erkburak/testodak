"use client";
import clsx from "clsx";
import katex from "katex";
import { Bold, FunctionSquare, Subscript, Superscript } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button, Dialog } from "@/components/ui";
import { parseMarkup } from "@/lib/markup";
const ciz = (tex: string, buyuk = false) => katex.renderToString(tex, { throwOnError: false, errorColor: "#cf3f59", strict: false, trust: false, output: "html", displayMode: buyuk, maxSize: 20, maxExpand: 200 });
function cip(tex: string) { const s = document.createElement("span"); s.contentEditable = "false"; s.dataset.tex = tex; s.title = "Formülü düzenlemek için dokunun"; s.className = "mx-px cursor-pointer rounded bg-mint/70 px-0.5 hover:bg-mint"; s.innerHTML = ciz(tex); return s; }
function kur(el: HTMLElement, v: string) {
  el.replaceChildren(); for (const k of parseMarkup(v)) { if (k.t === "br") el.append(document.createElement("br")); else if (k.t === "math") el.append(cip(k.v), "\u200b"); else if (k.b) { const b = document.createElement("strong"); b.textContent = k.v; el.append(b); } else el.append(k.v); }
  if (v.endsWith("\n")) el.append(document.createElement("br"));
}
/** Düzenlenen alanı yeniden `**kalın**` ve `$formül$` yazımına çevirir. */
function oku(el: HTMLElement): string {
  const l: { v: string; b: boolean }[] = [], ek = (v: string, b: boolean) => { const s = l.at(-1); if (s && s.b === b) s.v += v; else l.push({ v, b }); }, dolu = () => l.some((x) => x.v) && !l.at(-1)!.v.endsWith("\n");
  const gez = (n: Node, b: boolean) => { for (const c of n.childNodes) { if (c.nodeType === 3) ek((c.textContent ?? "").replace(/\u200b/g, "").replace(/\u00a0/g, " ").replace(/\$/g, "\\$").replace(/\*\*/g, "* *"), b); else if (c instanceof HTMLElement) { if (c.dataset.tex !== undefined) ek(`$${c.dataset.tex}$`, false); else if (c.tagName === "BR") ek("\n", b); else { if (/^(DIV|P)$/.test(c.tagName) && dolu()) ek("\n", b); const w = c.style.fontWeight; gez(c, /^(B|STRONG)$/.test(c.tagName) || w === "bold" || +w >= 600 ? true : w === "normal" || w === "400" ? false : b); } } } };
  gez(el, false); return l.map((x) => (x.b ? x.v.split("\n").map((s) => (s.trim() ? `**${s}**` : s)).join("\n") : x.v)).join("").replace(/\n$/, "");
}
const KALIP: [string, string, string][] = [["Kesir", "\\frac{a}{b}", "\\frac{a}{b}"], ["Karekök", "\\sqrt{x}", "\\sqrt{x}"], ["Üs", "x^{2}", "x^{2}"], ["Alt indis", "x_{1}", "x_{1}"], ["Küpkök", "\\sqrt[3]{x}", "\\sqrt[3]{x}"], ["Çarpı", "\\times", "\\times "], ["Nokta", "\\cdot", "\\cdot "], ["Bölü", "\\div", "\\div "], ["Küçük eşit", "\\le", "\\le "], ["Büyük eşit", "\\ge", "\\ge "], ["Eşit değil", "\\ne", "\\ne "], ["Pi", "\\pi", "\\pi "], ["Derece", "90^{\\circ}", "^{\\circ}"], ["Ok", "\\rightarrow", "\\rightarrow "], ["Delta", "\\Delta", "\\Delta "], ["Açı", "\\widehat{ABC}", "\\widehat{ABC}"], ["Toplam", "\\sum_{i=1}^{n}", "\\sum_{i=1}^{n}"], ["Üçgen", "\\triangle", "\\triangle "]];
/** Formül yazma alanı: hazır kalıplar ve anlık görünüm. */
export function FormulAlani({ tex, on, odak }: { tex: string; on: (t: string) => void; odak?: boolean }) {
  const r = useRef<HTMLTextAreaElement>(null), ekle = (s: string) => { const e = r.current!, a = e.selectionStart, z = e.selectionEnd; on(tex.slice(0, a) + s + tex.slice(z)); const m = s.match(/\{([a-zA-Z]+)\}/); requestAnimationFrame(() => { e.focus(); if (m) e.setSelectionRange(a + m.index! + 1, a + m.index! + 1 + m[1].length); else e.setSelectionRange(a + s.length, a + s.length); }); };
  return <div><div className="mb-2 flex flex-wrap gap-1.5">{KALIP.map(([ad, g, s]) => <button key={ad} type="button" title={ad} aria-label={`${ad} ekle`} onMouseDown={(e) => e.preventDefault()} onClick={() => ekle(s)} className="grid h-10 min-w-10 place-items-center rounded-lg border border-line bg-white px-2 text-sm hover:border-pine" dangerouslySetInnerHTML={{ __html: ciz(g) }} />)}</div>
    <textarea ref={r} autoFocus={odak} className="alan !min-h-[60px] font-mono text-sm" aria-label="Formül" spellCheck={false} value={tex} maxLength={3000} placeholder="Örn. x^2 + 3x = 10" onChange={(e) => on(e.target.value)} /><div className="mt-2 grid min-h-16 place-items-center overflow-x-auto rounded-xl bg-paper px-3 py-3 text-lg" aria-label="Formülün görünümü" dangerouslySetInnerHTML={{ __html: tex.trim() ? ciz(tex, true) : "<span class='text-sm'>Formülün görünümü</span>" }} /></div>;
}
export function MetinAlani({ value, on, yer, etiket, className, tekSatir, onEnter, onBosSil, odak }: { value: string; on: (v: string) => void; yer: string; etiket: string; className?: string; tekSatir?: boolean; onEnter?: () => void; onBosSil?: () => void; odak?: boolean }) {
  const el = useRef<HTMLDivElement>(null), son = useRef<string | null>(null), aralik = useRef<Range | null>(null), [acik, setAcik] = useState(false), [f, setF] = useState<{ tex: string; eski: HTMLElement | null } | null>(null), cb = useRef(on); useEffect(() => { cb.current = on; });
  useLayoutEffect(() => { if (el.current && value !== son.current) { son.current = value; kur(el.current, value); } }, [value]);
  useEffect(() => { if (odak) { const e = el.current; if (!e) return; e.focus({ preventScroll: true }); const s = getSelection(); s?.selectAllChildren(e); s?.collapseToEnd(); } }, [odak]);
  const bildir = () => { const v = oku(el.current!); if (v !== son.current) { son.current = v; cb.current(v); } };
  const sakla = () => { const s = getSelection(); aralik.current = s?.rangeCount && el.current?.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null; };
  const ekle = (n: Node[]) => { const e = el.current!; let r = aralik.current; if (!r) { r = document.createRange(); r.selectNodeContents(e); r.collapse(false); } r.deleteContents(); const p = document.createDocumentFragment(); p.append(...n); const z = n.at(-1)!; r.insertNode(p); e.focus(); const s = getSelection(), k = document.createRange(); k.setStartAfter(z); s?.removeAllRanges(); s?.addRange(k); bildir(); };
  const formul = (kalip: string) => { sakla(); setF({ tex: kalip.replace("%", getSelection()?.toString().trim() ?? ""), eski: null }); };
  const bitir = () => { const t = f!.tex.trim(); if (f!.eski) { if (t) f!.eski.replaceWith(cip(t)); else f!.eski.remove(); bildir(); } else if (t) ekle([cip(t), document.createTextNode("\u200b")]); setF(null); };
  return <div className="relative min-w-0 flex-1">
    {acik && <div role="toolbar" aria-label="Yazı araçları" className="absolute -top-9 right-0 z-30 flex gap-0.5 rounded-lg border border-line bg-white p-0.5 shadow-pop" onMouseDown={(e) => e.preventDefault()}>{([["Kalın", Bold, () => { document.execCommand("bold"); bildir(); }], ["Üs ekle", Superscript, () => formul("%^{2}")], ["Alt indis ekle", Subscript, () => formul("%_{2}")], ["Formül ekle", FunctionSquare, () => formul("%")]] as const).map(([ad, I, fn]) => <button key={ad} type="button" title={ad} aria-label={ad} onClick={fn} className="grid size-8 place-items-center rounded-md text-soft hover:bg-ink/5 hover:text-ink"><I className="size-4" /></button>)}</div>}
    <div ref={el} role="textbox" aria-label={etiket} aria-multiline={!tekSatir} contentEditable suppressContentEditableWarning spellCheck data-bos={!value || undefined} data-yer={yer} onInput={bildir} onFocus={() => setAcik(true)} onBlur={() => { setAcik(false); bildir(); }}
      onClick={(e) => { const c = (e.target as HTMLElement).closest<HTMLElement>("[data-tex]"); if (c) setF({ tex: c.dataset.tex!, eski: c }); }}
      onPaste={(e) => { e.preventDefault(); let t = e.clipboardData.getData("text/plain").replace(/\r/g, ""); if (tekSatir) t = t.replace(/\s*\n\s*/g, " "); document.execCommand("insertText", false, t); }}
      onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); if (onEnter && !e.shiftKey) onEnter(); else if (!tekSatir) document.execCommand("insertLineBreak"); } else if (e.key === "Backspace" && !value && onBosSil) { e.preventDefault(); onBosSil(); } }}
      className={clsx("not-metin soru-metin min-h-[1.6em] w-full rounded-md px-1.5 py-0.5 break-words whitespace-pre-wrap outline-none focus:bg-white focus:ring-2 focus:ring-pine/25", className)} />
    {f && <Dialog open onClose={() => setF(null)} title={f.eski ? "Formülü düzenle" : "Formül ekle"} footer={<><Button v="ikincil" onClick={() => setF(null)}>Vazgeç</Button><Button onClick={bitir}>{f.eski ? "Uygula" : "Ekle"}</Button></>}><FormulAlani odak tex={f.tex} on={(tex) => setF({ ...f, tex })} /></Dialog>}
  </div>;
}
