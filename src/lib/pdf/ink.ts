import type { Box, InkGrid, PageData } from "./types";

export const CELL = 0.5; // pt
const DIFF = 38; // zemin renginden sapma eşiği
const STRONG = 140; // bunun altı "soluk" (filigran, açık dolgu) sayılır

const WEAK = 64;
const lvl = (d: number) => (d < 18 ? 0 : d < 50 ? 1 : d < 82 ? 2 : 3);

/** RGBA görüntüden mürekkep ızgarası çıkarır. Zemin rengi görüntüden tahmin edilir. */
export function buildInk(px: Uint8Array | Uint8ClampedArray, w: number, h: number, widthPt: number, heightPt: number): InkGrid {
  const hist = [new Uint32Array(32), new Uint32Array(32), new Uint32Array(32)];
  const step = 4 * 7;
  for (let i = 0; i + 3 < px.length; i += step) for (let c = 0; c < 3; c++) hist[c][px[i + c] >> 3]++;
  const bg = hist.map((hh) => { let m = 0; for (let i = 1; i < 32; i++) if (hh[i] > hh[m]) m = i; return m * 8 + 4; });
  const cols = Math.ceil(widthPt / CELL), rows = Math.ceil(heightPt / CELL);
  const data = new Uint8Array(cols * rows);
  const sx = cols / w, sy = rows / h;
  for (let y = 0; y < h; y++) {
    const r = Math.min(rows - 1, (y * sy) | 0) * cols;
    for (let x = 0, i = y * w * 4; x < w; x++, i += 4) {
      const d = Math.max(Math.abs(px[i] - bg[0]), Math.abs(px[i + 1] - bg[1]), Math.abs(px[i + 2] - bg[2]));
      if (d <= DIFF) continue;
      const k = r + Math.min(cols - 1, (x * sx) | 0), v = d > STRONG ? 2 : WEAK | (lvl(bg[0] - px[i]) << 4) | (lvl(bg[1] - px[i + 1]) << 2) | lvl(bg[2] - px[i + 2]);
      if (data[k] !== 2) data[k] = v;
    }
  }
  return { cols, rows, data };
}

const c0 = (v: number, max: number) => Math.max(0, Math.min(max, Math.floor(v / CELL)));
const c1 = (v: number, max: number) => Math.max(0, Math.min(max, Math.ceil(v / CELL)));

export function erase(ink: InkGrid, b: Box) {
  const x0 = c0(b.x, ink.cols), x1 = c1(b.x + b.w, ink.cols), y1 = c1(b.y + b.h, ink.rows);
  for (let y = c0(b.y, ink.rows); y < y1; y++) ink.data.fill(0, y * ink.cols + x0, y * ink.cols + x1);
}

/** Verilen satır aralığında (pt) x0–x1 boyunca içerik var mı? */
export function rowHasInk(ink: InkGrid, row: number, x0: number, x1: number) {
  const s = row * ink.cols, b = s + c1(x1, ink.cols);
  for (let i = s + c0(x0, ink.cols); i < b; i++) if (ink.data[i]) return true;
  return false;
}

/** Bir alanın içindeki gerçek içeriğin en dar sınırlayıcı kutusu. */
export function tightBox(ink: InkGrid, b: Box): Box | null {
  const x0 = c0(b.x, ink.cols), x1 = c1(b.x + b.w, ink.cols), y0 = c0(b.y, ink.rows), y1 = c1(b.y + b.h, ink.rows);
  let l = x1, r = -1, t = -1, bt = -1;
  for (let y = y0; y < y1; y++) {
    const s = y * ink.cols;
    let any = false;
    for (let x = x0; x < x1; x++) if (ink.data[s + x]) { any = true; if (x < l) l = x; if (x > r) r = x; }
    if (any) { if (t < 0) t = y; bt = y; }
  }
  if (r < 0) return null;
  return { x: l * CELL, y: t * CELL, w: (r - l + 1) * CELL, h: (bt - t + 1) * CELL };
}

export function inkCount(ink: InkGrid, b: Box) {
  let n = 0;
  const x0 = c0(b.x, ink.cols), x1 = c1(b.x + b.w, ink.cols), y1 = c1(b.y + b.h, ink.rows);
  for (let y = c0(b.y, ink.rows); y < y1; y++) for (let x = x0; x < x1; x++) n += ink.data[y * ink.cols + x] ? 1 : 0;
  return n;
}

/** Şablon silindikten sonra ona bitişik kalan küçük artıkları temizler. */
function dropSpecks(ink: InkGrid, near: Uint8Array) {
  const { cols, data } = ink, seen = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) {
    if (!data[i] || seen[i]) continue;
    const comp = [i];
    seen[i] = 1;
    let touch = false;
    for (let k = 0; k < comp.length && comp.length < 400; k++) {
      const c = comp[k];
      for (let dy = -3; dy <= 3 && !touch; dy++) for (let dx = -3; dx <= 3; dx++) if (near[c + dy * cols + dx]) touch = true;
      for (const o of [-1, 1, -cols, cols, -cols - 1, -cols + 1, cols - 1, cols + 1]) if (data[c + o] && !seen[c + o]) { seen[c + o] = 1; comp.push(c + o); }
    }
    if (touch && comp.length < 14) for (const c of comp) data[c] = 0;
  }
}

/** Çevresi (7 pt) tamamen boş olan minik lekeleri siler; noktalama ve "i" noktaları metne yakın olduğundan etkilenmez. */
export function dropIsolated(ink: InkGrid) {
  const { cols, rows, data } = ink, seen = new Uint8Array(data.length), R = 7 / CELL;
  for (let i = 0; i < data.length; i++) {
    if (!data[i] || seen[i]) continue;
    const comp = [i];
    seen[i] = 1;
    for (let k = 0; k < comp.length && comp.length < 60; k++)
      for (const o of [-1, 1, -cols, cols, -cols - 1, -cols + 1, cols - 1, cols + 1]) { const c = comp[k] + o; if (data[c] && !seen[c]) { seen[c] = 1; comp.push(c); } }
    if (comp.length > 24) continue;
    const xs = comp.map((c) => c % cols), ys = comp.map((c) => (c / cols) | 0);
    const own = new Set(comp);
    let alone = true;
    for (let y = Math.max(0, Math.min(...ys) - R); alone && y <= Math.min(rows - 1, Math.max(...ys) + R); y++)
      for (let x = Math.max(0, Math.min(...xs) - R); x <= Math.min(cols - 1, Math.max(...xs) + R); x++) if (data[y * cols + x] && !own.has(y * cols + x)) { alone = false; break; }
    if (alone) for (const c of comp) data[c] = 0;
  }
}

/**
 * Sayfaların çoğunda aynı yerde duran içerik (sütun çizgisi, üst bant, filigran)
 * sorulara ait değildir; maskeden çıkarılır.
 */
export function removeTemplateInk(pages: PageData[]) {
  if (pages.length < 6) return;
  const codes = new Uint32Array(256);
  let codeTotal = 0;
  const groups = new Map<string, PageData[]>();
  for (const p of pages) {
    const k = `${p.ink.cols}x${p.ink.rows}`;
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  for (const g of groups.values()) {
    if (g.length < 6) continue;
    // Tek/çift sayfa düzenleri farklı olabilir.
    for (const set of g.length >= 12 ? [g.filter((p) => p.no % 2), g.filter((p) => !(p.no % 2))] : [g]) {
      if (set.length < 6) continue;
      const n = set[0].ink.data.length, sum = new Uint16Array(n), weak = new Uint16Array(n);
      for (const p of set) for (let i = 0; i < n; i++) { const v = p.ink.data[i]; if (v) sum[i]++; if (v >= WEAK) weak[i]++; }
      const weakLimit = Math.max(3, set.length * 0.25);
      const limit = Math.ceil(set.length * 0.72);
      const { cols, rows } = set[0].ink;
      // Üst/alt bant: şablon içeriğinin geniş yer kapladığı en iç satıra kadar her şey sayfa süsüdür.
      const wide = (r: number) => { let c = 0; for (let x = 0; x < cols; x++) if (sum[r * cols + x] >= limit) c++; return c >= cols * 0.06; };
      let headAll = -1, foot = rows;
      for (let r = 0; r < rows * 0.14; r++) if (wide(r)) headAll = r;
      for (let r = rows - 1; r > rows * 0.87; r--) if (wide(r)) foot = r;
      for (const p of set) for (let i = 0; i < n; i++) if (p.ink.data[i] >= WEAK && weak[i] >= weakLimit) { codes[p.ink.data[i]]++; codeTotal++; }
      for (const p of set) {
        const d = p.ink.data;
        // İlk soru satırını asla banda dâhil etme.
        const first = Math.min(rows, ...p.words.filter((w) => /^\d{1,3}\s*[.)]/.test(w.text.trim())).map((w) => w.box.y / CELL - 4));
        const head = Math.floor(Math.min(headAll, first));
        d.fill(0, 0, Math.max(0, (head + 3) * cols));
        d.fill(0, Math.max(0, foot - 2) * cols);
        p.words = p.words.filter((w) => { const m = (w.box.y + w.box.h / 2) / CELL; return m > head + 2 && m < foot - 2; });
        const near = new Uint8Array(n);
        for (let i = 0; i < n; i++) if (sum[i] >= limit || (d[i] >= WEAK && weak[i] >= weakLimit)) { d[i] = 0; for (const k of [-1, 1, -cols, cols, -2, 2]) if (sum[i + k] >= limit * 0.6 || d[i + k] >= WEAK) d[i + k] = 0; near[i] = 1; }
        dropSpecks(p.ink, near);
      }
    }
  }
  // Filigran bazı sayfalarda kaymış olabilir: baskın filigran renklerini tüm belgede temizle.
  const mark = [...codes.keys()].filter((c) => {
    const [r, g, b] = [(c >> 4) & 3, (c >> 2) & 3, c & 3];
    return codes[c] > codeTotal * 0.1 && codeTotal > 20000 && Math.max(r, g, b) - Math.min(r, g, b) >= 1;
  });
  if (mark.length) for (const p of pages) {
    const d = p.ink.data, near = new Uint8Array(d.length), h = new Uint32Array(256);
    for (let i = 0; i < d.length; i++) h[d[i]]++;
    // Aynı filigran bazı sayfalarda (ör. testin ilk sayfası) daha koyu basılabilir: aynı ton, geniş alan.
    const tone = (c: number) => { const v = [(c >> 4) & 3, (c >> 2) & 3, c & 3], m = Math.max(...v); return v.map((k) => (k >= m - 1 && k > 0 ? 1 : 0)).join(""); };
    const tones = new Set(mark.map(tone));
    const local = [...h.keys()].filter((c) => c >= WEAK && h[c] > 25_000 && tones.has(tone(c)));
    const kill = new Set([...mark, ...local]);
    for (let i = 0; i < d.length; i++) if (kill.has(d[i])) { d[i] = 0; near[i] = 1; }
    for (let i = 0; i < d.length; i++) if (d[i] >= WEAK && (near[i - 1] || near[i + 1] || near[i - p.ink.cols] || near[i + p.ink.cols])) d[i] = 0;
    dropSpecks(p.ink, near);
  }
}

/** Orta bölgedeki ince dikey çizgileri (kesikli de olabilir) ve sayfa altı/üstü yatay çizgileri siler. */
export function removeRules(page: PageData) {
  // Önce yalnızca koyu mürekkep (filigranla kesişen çizgiler), sonra tümü.
  rulesPass(page, (v) => v === 2);
  rulesPass(page, (v) => v > 0);
}

function rulesPass(page: PageData, has: (v: number) => boolean) {
  const { ink } = page, { cols, rows, data } = ink;
  const minRun = 12 / CELL;
  for (let x = Math.floor(cols * 0.2); x < cols * 0.8; x++) {
    const runs: [number, number][] = [];
    let a = -1, gap = 0;
    for (let y = 0; y <= rows; y++) {
      const on = y < rows && has(data[y * cols + x]);
      if (on) { if (a < 0) a = y; gap = 0; }
      else if (a >= 0 && (++gap > 3 || y === rows)) { if (y - gap - a + 1 >= minRun) runs.push([a, y - gap]); a = -1; gap = 0; }
    }
    // İnce olmalı: çevresindeki toplam kalınlık 5 pt'yi geçmemeli.
    const thin = runs.filter(([p, q]) => {
      let w = 0, n = 0;
      for (let y = p; y <= q; y += 12) { n++; for (let k = -12; k <= 12; k++) w += has(data[y * cols + x + k] ?? 0) ? 1 : 0; }
      return w / n <= 9;
    });
    if (thin.reduce((n, [p, q]) => n + q - p, 0) < rows * 0.38) continue;
    // Çizginin iki parçası arasındaki dikey yazı da oluğa aittir.
    let top = thin[0][0], bot = thin[thin.length - 1][1];
    // Çizginin zayıf/kesik uçlarını da kapsa.
    const line = (y: number) => data[y * cols + x - 1] || data[y * cols + x] || data[y * cols + x + 1];
    for (let y = top, miss = 0; y >= 0 && miss < 24; y--) if (line(y)) { top = y; miss = 0; } else miss++;
    for (let y = bot, miss = 0; y < rows && miss < 24; y++) if (line(y)) { bot = y; miss = 0; } else miss++;
    for (let y = top; y <= bot; y++) data.fill(0, y * cols + x - 7, y * cols + x + 8);
  }
  for (let y = 0; y < rows; y++) {
    if (y > rows * 0.14 && y < rows * 0.88) continue;
    let run = 0, best = 0, end = 0;
    for (let x = 0; x < cols; x++) { if (data[y * cols + x]) { if (++run > best) { best = run; end = x; } } else run = 0; }
    if (best > cols * 0.55) data.fill(0, y * cols + end - best + 1, y * cols + end + 1);
  }
}

/** Sütun arasındaki şeridin tamamen içinde kalan artıkları (çizgi parçaları, dikey yazı) siler; şeride taşan şekillere dokunmaz. */
export function cleanStrip(ink: InkGrid, x0: number, x1: number, keep: (y: number) => boolean = () => false) {
  const { cols, rows, data } = ink, a = Math.ceil(x0 / CELL), b = Math.floor(x1 / CELL), seen = new Set<number>();
  for (let y = 0; y < rows; y++) if (!keep(y * CELL)) for (let x = a; x <= b; x++) {
    const i = y * cols + x;
    if (!data[i] || seen.has(i)) continue;
    const comp = [i];
    seen.add(i);
    let inside = true;
    for (let k = 0; k < comp.length; k++) {
      const cx = comp[k] % cols;
      if (cx <= a || cx >= b) { inside = false; }
      if (!inside) continue;
      for (const o of [-1, 1, -cols, cols, -cols - 1, -cols + 1, cols - 1, cols + 1]) { const c = comp[k] + o; if (data[c] && !seen.has(c)) { seen.add(c); comp.push(c); } }
    }
    if (inside) for (const c of comp) data[c] = 0;
  }
}

/** Sayfa eğikliğini (derece) satır izdüşümünün keskinliğinden tahmin eder. */
export function estimateSkew(ink: InkGrid): number {
  const { cols, rows, data } = ink, pts: number[] = [];
  for (let y = 0; y < rows; y += 1) for (let x = (y % 3); x < cols; x += 3) if (data[y * cols + x] === 2) pts.push(x - cols / 2, y);
  if (pts.length < 2000) return 0;
  const score = (deg: number) => {
    const t = Math.tan((deg * Math.PI) / 180), h = new Uint32Array(rows + 400);
    for (let i = 0; i < pts.length; i += 2) h[Math.round(pts[i + 1] - pts[i] * t) + 200]++;
    let s = 0;
    for (let i = 1; i < h.length; i++) s += (h[i] - h[i - 1]) ** 2;
    return s;
  };
  let best = 0, bs = score(0) * 1.03;
  for (let d = -5; d <= 5; d += 0.5) { const s = score(d); if (s > bs) { bs = s; best = d; } }
  for (let d = best - 0.4; d <= best + 0.4; d += 0.1) { const s = score(d); if (s > bs) { bs = s; best = d; } }
  return Math.abs(best) < 0.12 ? 0 : best;
}

/** Ortadaki boş oluğun yeri (pt); yoksa 0. */
export function scanGutter(ink: InkGrid): number {
  const { cols, rows, data } = ink;
  let used = 0;
  const n = new Uint32Array(cols);
  for (let y = 0; y < rows; y++) { let any = 0; for (let x = 0; x < cols; x++) if (data[y * cols + x]) { n[x]++; any = 1; } used += any; }
  let run = 0, len = 0, end = 0;
  for (let x = Math.floor(cols * 0.42); x < cols * 0.58; x++) { if (n[x] < used * 0.13) { if (++run > len) { len = run; end = x; } } else run = 0; }
  return len * CELL >= 6 ? (end - len / 2) * CELL : 0;
}
