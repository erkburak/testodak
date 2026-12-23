import type { Chart } from "./soru";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const nf = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
export const CHART_W = 360, CHART_H = 200;
/** Siyah-beyaz baskıda da okunan, verisi sorudan gelen grafik. Web ve PDF aynı çizimi kullanır. */
export function chartSvg(g: Chart): string {
  const W = CHART_W, H = CHART_H, T = (x: number, y: number, s: string, a = "middle", z = 9, w = "normal") => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}" font-size="${z}" font-weight="${w}" fill="#222">${esc(s)}</text>`;
  let o = g.baslik ? T(W / 2, 13, g.baslik, "middle", 10.5, "bold") : "";
  if (g.tur === "pasta") {
    const v = g.degerler.map((x) => Math.max(0, x)), sum = v.reduce((a, b) => a + b, 0) || 1, cx = 105, cy = 110, r = 78; let a = -Math.PI / 2;
    v.forEach((x, i) => {
      const s = (x / sum) * Math.PI * 2, e = a + s, f = `hsl(0,0%,${40 + (i * 45) / Math.max(1, v.length - 1)}%)`;
      o += s > 6.2831 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}" stroke="#222"/>` : `<path d="M${cx} ${cy}L${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}A${r} ${r} 0 ${s > Math.PI ? 1 : 0} 1 ${(cx + r * Math.cos(e)).toFixed(2)} ${(cy + r * Math.sin(e)).toFixed(2)}Z" fill="${f}" stroke="#222" stroke-width="0.8"/>`;
      o += `<rect x="205" y="${34 + i * 13}" width="9" height="9" fill="${f}" stroke="#222" stroke-width="0.6"/>` + T(219, 42 + i * 13, `${g.etiketler[i]}: ${nf(x)}`, "start"); a = e;
    });
  } else {
    const L = 40, R = W - 8, B = H - 24, Y0 = 24, hi = Math.max(...g.degerler, 0), lo = Math.min(...g.degerler, 0), raw = (hi - lo || 1) / 5, p = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 5, 10].map((m) => m * p).find((x) => x >= raw)!;
    const top = Math.ceil(hi / st) * st, bot = Math.floor(lo / st) * st, y = (v: number) => B - ((v - bot) / (top - bot || 1)) * (B - Y0), n = g.degerler.length, bw = (R - L) / n;
    for (let v = bot; v <= top + st / 2; v += st) o += `<line x1="${L}" x2="${R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#ccc" stroke-width="0.6"/>` + T(L - 5, y(v) + 3, nf(+v.toFixed(6)), "end", 8.5);
    const pts = g.degerler.map((v, i) => [L + bw * (i + 0.5), y(v)]);
    if (g.tur === "sutun") pts.forEach(([x, yy]) => { o += `<rect x="${(x - bw * 0.3).toFixed(1)}" y="${Math.min(yy, y(0)).toFixed(1)}" width="${(bw * 0.6).toFixed(1)}" height="${Math.abs(yy - y(0)).toFixed(1)}" fill="#8f9aa8" stroke="#222" stroke-width="0.7"/>`; });
    else { o += `<polyline points="${pts.map((q) => q.map((c) => c.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="#222" stroke-width="1.6"/>`; for (const [x, yy] of pts) o += `<circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="2.8" fill="#222"/>`; }
    o += `<line x1="${L}" x2="${L}" y1="${Y0}" y2="${B}" stroke="#222"/><line x1="${L}" x2="${R}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}" stroke="#222"/>`;
    const max = Math.max(3, Math.floor(bw / 4.8)); g.etiketler.forEach((e, i) => { o += T(L + bw * (i + 0.5), B + 13, e.length > max ? e.slice(0, max - 1) + "…" : e); });
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${o}</svg>`;
}
