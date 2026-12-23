import { BITS, CELL, CODE_X, CODE_Y, CORNERS, decodeCode, FID, formLayout, PAGE, R, type FormSpec } from "./form";
/** Tarayıcıda da sunucuda da çalışır: yalnızca gri tonlu piksel dizisi ister. */
export interface Gray { w: number; h: number; d: Uint8Array | Uint8ClampedArray }
export interface Reading {
  kod: number; /** Okunamayan basamak "?" olur; tamamen boşsa "" */ number: string; /** "" boş, "?" belirsiz */ booklet: string;
  /** Soru başına harf; "" boş, "*" çift işaret, "?" belirsiz */ answers: string[]; /** Soru başına güven, 0-1 */ conf: number[]; confidence: number; /** Kabarcık doluluk oranları (soru başına), düzeltme ekranında ipucu olur */ fills: number[][];
}
type H = number[];
export class ReadError extends Error { constructor(public code: "kose" | "kod" | "baska" | "bulanik", m: string) { super(m); } }
export function toGray(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): Gray { const d = new Uint8Array(w * h); for (let i = 0, j = 0; i < d.length; i++, j += 4) d[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8; return { w, h, d }; }
/** Dört nokta eşlemesinden perspektif dönüşümü (mm → piksel). */
export function homography(src: [number, number][], dst: [number, number][]): H | null {
  const m: number[][] = []; for (let i = 0; i < 4; i++) { const [x, y] = src[i], [u, v] = dst[i]; m.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); }
  for (let c = 0; c < 8; c++) { let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r; if (Math.abs(m[p][c]) < 1e-9) return null; [m[c], m[p]] = [m[p], m[c]]; for (let r = 0; r < 8; r++) if (r !== c) { const k = m[r][c] / m[c][c]; if (k) for (let j = c; j < 9; j++) m[r][j] -= k * m[c][j]; } }
  return [...m.map((r, i) => r[8] / r[i]), 1];
}
const px = (t: H, x: number, y: number): [number, number] => { const w = t[6] * x + t[7] * y + 1; return [(t[0] * x + t[1] * y + t[2]) / w, (t[3] * x + t[4] * y + t[5]) / w]; };
function at(g: Gray, x: number, y: number) { if (x < 0 || y < 0 || x >= g.w - 1 || y >= g.h - 1) return 255; const i = x | 0, j = y | 0, a = x - i, b = y - j, p = j * g.w + i; return (g.d[p] * (1 - a) + g.d[p + 1] * a) * (1 - b) + (g.d[p + g.w] * (1 - a) + g.d[p + g.w + 1] * a) * b; }
interface Blob { x: number; y: number; a: number }
/** Dolu kare benzeri lekeler. Alanın ikinci momentlere oranı, eğik ve yamuk karelerde de 1'e yakındır. */
function solids(g: Gray, sum: Float64Array, win: number, k: number): Blob[] {
  const { w, h, d } = g, W = w + 1, st: number[][] = [], par: number[] = [], find = (i: number) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  let prev: [number, number, number][] = [];
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - win), y1 = Math.min(h, y + win + 1), cur: [number, number, number][] = []; let s = -1, pi = 0;
    for (let x = 0; x <= w; x++) {
      let on = false; if (x < w) { const x0 = Math.max(0, x - win), x1 = Math.min(w, x + win + 1), t = sum[y1 * W + x1] - sum[y0 * W + x1] - sum[y1 * W + x0] + sum[y0 * W + x0]; on = d[y * w + x] * (x1 - x0) * (y1 - y0) < t * k; }
      if (on) { if (s < 0) s = x; } else if (s >= 0) {
        const e = x - 1, n = x - s, id = par.length, mx = (s + e) / 2; par.push(id); st.push([n, n * mx, n * y, n * mx * mx + (n * (n * n - 1)) / 12, n * y * y, n * mx * y]);
        while (pi < prev.length && prev[pi][1] < s - 1) pi++; for (let q = pi; q < prev.length && prev[q][0] <= e + 1; q++) { const a = find(prev[q][2]), b = find(id); if (a !== b) par[b] = a; } cur.push([s, e, id]); s = -1;
      }
    }
    prev = cur;
  }
  for (let i = 0; i < par.length; i++) { const r = find(i); if (r !== i) for (let j = 0; j < 6; j++) st[r][j] += st[i][j]; }
  const out: Blob[] = [], lo = (Math.min(w, h) * 0.008) ** 2, hi = (Math.max(w, h) * 0.06) ** 2;
  for (let i = 0; i < par.length; i++) { if (par[i] !== i) continue; const [a, sx, sy, xx, yy, xy] = st[i]; if (a < lo || a > hi) continue; const cx = sx / a, cy = sy / a, vx = xx / a - cx * cx + 1 / 12, vy = yy / a - cy * cy + 1 / 12, c = xy / a - cx * cy, det = vx * vy - c * c; if (det <= 0) continue; const r = a / (12 * Math.sqrt(det)); if (r > 0.86 && r < 1.12 && Math.max(vx, vy) / Math.min(vx, vy) < 5) out.push({ x: cx, y: cy, a }); }
  return out.sort((p, q) => q.a - p.a).slice(0, 16);
}
interface Pose { t: H; kod: number; black: number; /** Üst şeridin ortadaki yay yüksekliği, mm */ bow: number }
function decode(g: Gray, q: Blob[]): Pose | null {
  for (let r = 0; r < 4; r++) {
    const t = homography(CORNERS, [0, 1, 2, 3].map((i) => [q[(i + r) % 4].x, q[(i + r) % 4].y])); if (!t) continue;
    const mean = (x: number, y: number, s: number) => { let n = 0; for (const a of [-s, 0, s]) for (const b of [-s, 0, s]) n += at(g, ...px(t, x + a, y + b)); return n / 9; };
    // Kıvrılan kâğıtta şerit iki köşe arasında yay çizer: yay yüksekliği sağlama toplamı tutana kadar denenir.
    // Şeridin hemen altı her zaman boş kâğıttır; hücreler kendi altındaki beyaza göre ölçülür.
    let kod: number | null = null, bow = 0; for (let n = 0; n < 19 && kod === null; n++) { bow = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.6; const v = Array.from({ length: BITS }, (_, i) => { const x = CODE_X + (i + 0.5) * CELL, y = CODE_Y + bow * Math.sin(((x - CORNERS[0][0]) / (CORNERS[1][0] - CORNERS[0][0])) * Math.PI); return mean(x, y, 0.7) / Math.max(mean(x, y + 4.6, 0.5), 20); }), max = Math.max(...v), min = Math.min(...v); if (max - min >= 0.3) kod = decodeCode(v.map((x) => x < (max + min) / 2)); } if (kod === null) continue;
    const black = CORNERS.reduce((s, [x, y]) => { const inx = x < 100 ? 1 : -1, w = Math.max(20, mean(x + inx * 7, y, 0.5)); return s + 1 - Math.min(1, mean(x, y, 2) / w); }, 0) / 4; return { t, kod, black, bow };
  }
  return null;
}
/** Köşe karelerini bulur, yönü ve form kodunu çözer. */
export function locate(g: Gray): Pose {
  const { w, h, d } = g, W = w + 1, sum = new Float64Array(W * (h + 1)); for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) { r += d[y * w + x]; sum[(y + 1) * W + x + 1] = sum[y * W + x + 1] + r; } }
  const m = Math.min(w, h); let quad = false;
  for (const [win, k] of [[m / 12, 0.68], [m / 20, 0.6], [m / 8, 0.8], [m / 25, 0.75]] as const) {
    const b = solids(g, sum, Math.round(win), k), found: { q: Blob[]; a: number }[] = [];
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) for (let l = j + 1; l < b.length; l++) for (let n = l + 1; n < b.length; n++) {
      const s = [b[i], b[j], b[l], b[n]]; if (s[0].a > s[3].a * 4) continue; const cx = (s[0].x + s[1].x + s[2].x + s[3].x) / 4, cy = (s[0].y + s[1].y + s[2].y + s[3].y) / 4, q = s.sort((p, r) => Math.atan2(p.y - cy, p.x - cx) - Math.atan2(r.y - cy, r.x - cx));
      let area = 0, ok = true; for (let e = 0; e < 4; e++) { const A = q[e], B = q[(e + 1) % 4], C = q[(e + 2) % 4]; area += A.x * B.y - B.x * A.y; if ((B.x - A.x) * (C.y - B.y) - (B.y - A.y) * (C.x - B.x) <= 0) ok = false; } area /= 2; if (!ok || area < w * h * 0.08) continue;
      const L = q.map((A, e) => Math.hypot(A.x - q[(e + 1) % 4].x, A.y - q[(e + 1) % 4].y)), r = (L[0] + L[2]) / (L[1] + L[3]), asp = Math.min(r, 1 / r); if (asp < 0.42 || asp > 0.95 || Math.max(L[0] / L[2], L[2] / L[0], L[1] / L[3], L[3] / L[1]) > 1.8) continue;
      // Kare büyüklüğü, kâğıdın büyüklüğüyle orantılı olmalı.
      const rel = ((s[0].a + s[1].a + s[2].a + s[3].a) / 4 / area) * ((183 * 270) / (FID * FID)); if (rel > 0.5 && rel < 1.7) found.push({ q, a: area });
    }
    found.sort((p, q) => q.a - p.a); for (const f of found.slice(0, 40)) { quad = true; const p = decode(g, f.q); if (p) return p; }
  }
  throw quad ? new ReadError("kod", "Form kodu okunamadı. Üst şerit gölgede ya da bulanık olabilir.") : new ReadError("kose", "Formun dört köşesindeki kareler bulunamadı. Kâğıdın tamamı görünsün.");
}
const MARK = 0.4, BLANK = 0.14, TRACE = 0.2;
/** Bir öbekten seçim: emin olunmayan işaret asla cevap sayılmaz. */
export function decide(f: number[]): { i: number; s: "tamam" | "bos" | "cift" | "belirsiz"; c: number } {
  let i = 0, j = -1; f.forEach((v, k) => { if (v > f[i]) i = k; }); f.forEach((v, k) => { if (k !== i && (j < 0 || v > f[j])) j = k; }); const a = f[i], b = j < 0 ? 0 : f[j];
  if (a <= BLANK) return { i: -1, s: "bos", c: 0.7 + 0.3 * Math.min(1, (BLANK - a) / 0.1) };
  if (b >= MARK) return { i, s: "cift", c: 0.3 };
  if (a >= MARK && b < TRACE) return { i, s: "tamam", c: Math.min(1, 0.6 + Math.min(0.2, a - MARK) + Math.min(0.2, (TRACE - b) * 1.6)) };
  return { i, s: "belirsiz", c: 0.2 };
}
export function readForm(g: Gray, specs: FormSpec | FormSpec[]): { reading: Reading; pose: Pose } {
  const pose = locate(g), { t, black } = pose, spec = [specs].flat().find((s) => s.kod === pose.kod); if (!spec) throw new ReadError("baska", "Bu kâğıt başka bir optik forma ait.");
  const L = formLayout(spec), fill = L.groups.map((x) => x.bubbles.map(() => 0)), near4 = L.groups.map((x) => x.bubbles.map(() => 0)), ring = Array.from({ length: 12 }, (_, i) => [Math.cos((i * Math.PI) / 6) * R, Math.sin((i * Math.PI) / 6) * R]), disk: number[][] = []; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (a * a + b * b <= 17) disk.push([a * 0.33, b * 0.33]);
  // Üst şeridin yayından başlanıp aşağı inilir; her öbek en yakın komşusunun kaymasını başlangıç alır.
  const mid = (bl: number[]) => { const b = bl.flatMap((k) => L.groups[k].bubbles); return [b.reduce((s, q) => s + q.x, 0) / b.length, b.reduce((s, q) => s + q.y, 0) / b.length]; }, order = L.blocks.map((bl) => ({ bl, m: mid(bl) })).sort((p, q) => p.m[1] - q.m[1]), known: { m: number[]; o: number[] }[] = [], curled = () => new ReadError("bulanik", "Kâğıt çok kıvrılmış. Düz bir zemine koyup yeniden çekin.");
  let sharp = 0;
  for (const { bl, m: here } of order) {
    const bs = bl.flatMap((k) => L.groups[k].bubbles.map((b, i) => ({ ...b, k, i }))), xs = bs.map((b) => b.x), ys = bs.map((b) => b.y), x0 = Math.min(...xs) - 3, x1 = Math.max(...xs) + 3, y0 = Math.min(...ys) - 3, y1 = Math.max(...ys) + 3;
    const light: number[] = []; for (let y = y0; y <= y1; y += 0.8) for (let x = x0; x <= x1; x += 0.8) light.push(at(g, ...px(t, x, y))); light.sort((a, b) => a - b); const white = Math.max(20, light[Math.floor(light.length * 0.88)]);
    // Kabarcık çemberlerine oturtarak kâğıt kıvrımı ve mercek bozulmasını giderir.
    const near = known.length ? known.reduce((p, q) => (Math.hypot(q.m[0] - here[0], q.m[1] - here[1]) < Math.hypot(p.m[0] - here[0], p.m[1] - here[1]) ? q : p)) : null, o = near?.o ?? [0, pose.bow * Math.sin(((here[0] - CORNERS[0][0]) / (CORNERS[1][0] - CORNERS[0][0])) * Math.PI)];
    const score = (dx: number, dy: number, k = 0) => { let s = 0; for (const b of bs) for (const [a, c] of ring) s += 1 - Math.min(1, at(g, ...px(t, b.x + a + dx, b.y + c + dy + k * (b.x - here[0]))) / white); return s / (bs.length * 12) - 0.004 * Math.hypot(dx - o[0], dy - o[1]); };
    let best = [o[0], o[1], score(o[0], o[1])]; for (const [span, step] of [[1.5, 0.5], [0.4, 0.2], [0.1, 0.1]]) { const [cx, cy] = best; for (let a = -span; a <= span + 1e-6; a += step) for (let b = -span; b <= span + 1e-6; b += step) { const s = score(cx + a, cy + b); if (s > best[2]) best = [cx + a, cy + b, s]; } }
    // Kıvrımın yamacında satırlar hafifçe eğilir.
    let tilt = 0; for (const [span, step] of [[0.08, 0.02], [0.01, 0.01]]) { const [cx, cy, , c0] = [...best, tilt]; for (let k = c0 - span; k <= c0 + span + 1e-6; k += step) for (const a of [-0.3, 0, 0.3]) for (const b of [-0.6, -0.3, 0, 0.3, 0.6]) { const s = score(cx + a, cy + b, k) - Math.abs(k) * 0.05; if (s > best[2]) { best = [cx + a, cy + b, s]; tilt = k; } } }
    // Satır ya da şık atlama denetimi: kayan ızgaranın ucu boş kâğıda düşer; komşu öbekler arasında da ani sıçrama olamaz.
    const lines = new Map<string, number[]>(); for (const b of bs) { let s = 0; for (const [a, c] of ring) s += (1 - Math.min(1, at(g, ...px(t, b.x + a + best[0], b.y + c + best[1] + tilt * (b.x - here[0]))) / white)) / 12; for (const k of [`g${b.k}`, `i${b.i}`]) lines.set(k, [...(lines.get(k) ?? []), s]); }
    const means = [...lines.values()].map((v) => v.reduce((a, b) => a + b, 0) / v.length).sort((a, b) => a - b); if (means[0] < means[means.length >> 1] * 0.45) throw curled();
    for (const q of known) if (Math.hypot(q.m[0] - here[0], q.m[1] - here[1]) < 50 && Math.hypot(q.o[0] - best[0], q.o[1] - best[1]) > 2.6) throw curled();
    if (Math.hypot(best[0], best[1]) > 4.8) throw curled(); known.push({ m: here, o: best });
    sharp += best[2] / black / L.blocks.length;
    for (const b of bs) { const dark = (dx: number, dy: number) => { let s = 0; for (const [a, c] of disk) s += 1 - Math.min(1, at(g, ...px(t, b.x + a + best[0] + dx, b.y + c + best[1] + dy + tilt * (b.x - here[0]))) / white); return s / disk.length; }; fill[b.k][b.i] = dark(0, 0); near4[b.k][b.i] = Math.max(dark(1, 0), dark(-1, 0), dark(0, 1), dark(0, -1)); }
  }
  if (black < 0.35 || sharp < 0.13) throw new ReadError("bulanik", "Görüntü net değil. Işığı artırıp yeniden çekin.");
  const all = fill.flat().sort((a, b) => a - b), base = all[Math.floor(all.length * 0.3)] ?? 0, f = fill.map((r) => r.map((v) => Math.max(0, Math.round(((v - base) / Math.max(0.1, black - base)) * 100) / 100)));
  const pick = (k: number) => { let d = decide(f[k]); /* Merkezden taşan işaret boş sayılmaz. */ if (d.s === "bos" && Math.max(...near4[k]) > base + (black - base) * 0.3) d = { ...d, s: "belirsiz", c: 0.2 }; return { ...d, label: d.s === "tamam" ? L.groups[k].bubbles[d.i].label : d.s === "bos" ? "" : d.s === "cift" ? "*" : "?" }; };
  const no: string[] = [], answers = spec.rows.map(() => ""), conf = spec.rows.map(() => 1), fills: number[][] = spec.rows.map(() => []); let booklet = "", extra: number[] = [];
  L.groups.forEach((x, k) => { const p = pick(k); if (x.kind === "no") { no[x.i] = p.label === "*" ? "?" : p.label || " "; if (p.label) extra.push(p.c); } else if (x.kind === "kitapcik") { booklet = p.label === "*" ? "?" : p.label; extra.push(p.s === "bos" ? 0.2 : p.c); } else { answers[x.i] = p.label; conf[x.i] = Math.round(p.c * 100) / 100; fills[x.i] = f[k]; } });
  const c = [...L.groups.filter((x) => x.kind === "soru").map((x) => conf[x.i]), ...extra];
  return { pose, reading: { kod: pose.kod, number: no.join("").trim().replace(/ /g, "?"), booklet, answers, conf, fills, confidence: Math.round((c.reduce((a, b) => a + b, 0) / Math.max(1, c.length)) * 100) / 100 } };
}
/** Kâğıdı düz A4 görüntüsüne çevirir. */
export function rectify(g: Gray, t: H, scale = 5): Gray { const w = PAGE.w * scale, h = PAGE.h * scale, d = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = at(g, ...px(t, (x + 0.5) / scale, (y + 0.5) / scale)); return { w, h, d }; }
