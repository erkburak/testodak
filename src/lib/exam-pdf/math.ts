import "server-only";
import { mathjax } from "mathjax-full/js/mathjax.js";
import { TeX } from "mathjax-full/js/input/tex.js";
import { SVG } from "mathjax-full/js/output/svg.js";
import { liteAdaptor } from "mathjax-full/js/adaptors/liteAdaptor.js";
import { RegisterHTMLHandler } from "mathjax-full/js/handlers/html.js";
import "mathjax-full/js/input/tex/ams/AmsConfiguration.js";
import "mathjax-full/js/input/tex/newcommand/NewcommandConfiguration.js";
import "mathjax-full/js/input/tex/noundefined/NoUndefinedConfiguration.js";
export interface MathSvg { svg: string; w: number; h: number; depth: number }
let doc: ReturnType<typeof mathjax.document> | null = null, adaptor: ReturnType<typeof liteAdaptor>;
const cache = new Map<string, MathSvg | null>();
/** LaTeX'i vektör SVG'ye çevirir. Ölçüler em cinsindendir; ifade hatalıysa null döner. */
export function texToSvg(tex: string): MathSvg | null {
  if (cache.has(tex)) return cache.get(tex)!;
  if (!doc) { adaptor = liteAdaptor(); RegisterHTMLHandler(adaptor); doc = mathjax.document("", { InputJax: new TeX({ packages: ["base", "ams", "newcommand", "noundefined"], maxBuffer: 5000 }), OutputJax: new SVG({ fontCache: "none" }) }); }
  let r: MathSvg | null = null;
  try {
    const s = adaptor.innerHTML(doc.convert(tex, { display: false }) as never), ex = (n: string) => +(s.match(new RegExp(`${n}[=:]\\s*"?(-?[\\d.]+)ex`))?.[1] ?? 0) * 0.442;
    if (!s.includes("data-mjx-error")) r = { svg: s.replaceAll("currentColor", "#000").replace(/ (data-[\w-]+|role|focusable|aria-hidden|style)="[^"]*"/g, "").replace(/^<svg([^>]*?) width="[^"]*" height="[^"]*"/, "<svg$1"), w: ex(" width"), h: ex(" height"), depth: -ex("vertical-align") };
  } catch { r = null; }
  if (cache.size > 3000) cache.clear(); cache.set(tex, r); return r;
}
