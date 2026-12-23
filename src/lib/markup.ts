export type Tok = { t: "text"; v: string; b: boolean } | { t: "math"; v: string } | { t: "br" };
/** `$latex$`, `**kalın**` ve satır sonu içeren soru metnini parçalar. `\$` düz dolar işaretidir. */
export function parseMarkup(s: string): Tok[] {
  const out: Tok[] = []; let b = false, buf = "";
  const flush = () => { if (buf) out.push({ t: "text", v: buf, b }); buf = ""; };
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\" && s[i + 1] === "$") { buf += "$"; i++; }
    else if (s[i] === "$") {
      let j = i + 1; while (j < s.length && !(s[j] === "$" && s[j - 1] !== "\\")) j++;
      const v = s.slice(i + 1, j).trim();
      if (j < s.length && v && !v.includes("\n\n")) { flush(); out.push({ t: "math", v }); i = j; } else buf += "$";
    } else if (s[i] === "*" && s[i + 1] === "*") { flush(); b = !b; i++; }
    else if (s[i] === "\n") { flush(); out.push({ t: "br" }); }
    else if (s[i] !== "\r") buf += s[i];
  }
  flush(); return out;
}
/** Benzerlik karşılaştırması için sadeleştirilmiş metin. */
export const normalize = (s: string) => s.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export function similar(a: string, b: string) {
  const g = (s: string) => { const w = normalize(s).split(" "); return new Set(w.length < 3 ? w : w.slice(2).map((_, i) => w.slice(i, i + 3).join(" "))); };
  const x = g(a), y = g(b); let n = 0; for (const k of x) if (y.has(k)) n++;
  return n / Math.max(1, x.size + y.size - n);
}
export const plain = (s: string) => parseMarkup(s).map((t) => (t.t === "br" ? " " : t.v)).join("");
