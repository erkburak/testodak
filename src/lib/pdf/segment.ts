import { CELL, cleanStrip, dropIsolated, erase, inkCount, removeRules, removeTemplateInk, rowHasInk, tightBox } from "./ink";
import type { Box, DetectedOption, DetectedQuestion, DetectionResult, InkGrid, Line, PageData, Region, Word } from "./types";

const PAD = 4;
const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;
const median = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0);
const lower = (s: string) => s.toLocaleLowerCase("tr");

/** Okuma sırasındaki bir sütun parçası. */
interface Segment { page: PageData; x0: number; x1: number; y0: number; y1: number; lines: Line[]; left: number }
interface Marker { seg: number; line: Line; num: number; off: number; offR: number; lineIdx: number }

const RE_MARKER = /^(?:soru\s*[:.]?\s*|s\s*\.?\s*)?(\d{1,3})\s*(?:[.)\-–:]+)(?!\d)\s*/i;
const RE_SORU_ONLY = /^soru\s*[:.]?\s*(\d{1,3})\b\s*/i;
const RE_FOOTER = /(diğer sayfaya geçiniz|sonraki sayfaya geçiniz|arka sayfaya geçiniz|lütfen sayfayı çeviriniz)/;
const RE_END = /(test(iniz)?\s*bitti|sınav(ınız)?\s*bit|testi\s*bitti|cevaplarınızı\s*kontrol\s*ed|başarılar\s*dileri)/;
const RE_INSTRUCTION = /(bu\s*test(te|teki)|cevaplarınızı\s*,?\s*cevap|cevap\s*k[âa]ğıd|kısmına\s*işaretle|bu\s*bölümde.{0,40}soru)/;
const RE_SHARED = /(\d{1,3})\s*\.?\s*(?:[-–—]|ve|ile|,)\s*(\d{1,3})\s*\.?\s*(?:soru|\(?soru)/;
const RE_KEY = /cevap\s*anahtar/;

/* ---------- Satırlar ---------- */

export function buildLines(words: Word[]): Line[] {
  const ws = words.filter((w) => w.text.trim()).sort((a, b) => a.box.y + a.box.h / 2 - (b.box.y + b.box.h / 2));
  const groups: { words: Word[]; top: number; bot: number }[] = [];
  for (const w of ws) {
    const mid = w.box.y + w.box.h / 2;
    let hit = null as (typeof groups)[number] | null;
    for (let i = groups.length - 1; i >= 0 && i >= groups.length - 4; i--) {
      const g = groups[i];
      const ov = Math.min(g.bot, bottom(w.box)) - Math.max(g.top, w.box.y);
      if (ov > 0.55 * Math.min(w.box.h, g.bot - g.top) && mid > g.top && mid < g.bot) { hit = g; break; }
    }
    if (hit) hit.words.push(w);
    else groups.push({ words: [w], top: w.box.y, bot: bottom(w.box) });
  }
  return groups
    .map((g) => {
      const s = g.words.sort((a, b) => a.box.x - b.box.x);
      let text = "";
      s.forEach((w, i) => {
        const gap = i ? w.box.x - right(s[i - 1].box) : 0;
        text += (i && gap > w.box.h * 0.12 && !text.endsWith(" ") ? " " : "") + w.text;
      });
      const x = Math.min(...s.map((w) => w.box.x)), y = Math.min(...s.map((w) => w.box.y));
      return {
        text: text.replace(/\s+/g, " ").trim(), words: s,
        box: { x, y, w: Math.max(...s.map((w) => right(w.box))) - x, h: Math.max(...s.map((w) => bottom(w.box))) - y },
      };
    })
    .sort((a, b) => a.box.y - b.box.y);
}

/* ---------- Üst/alt bilgi temizliği ---------- */

function stripRunning(pages: PageData[]) {
  const norm = (s: string) => lower(s).replace(/\d+/g, "#").replace(/\s+/g, "");
  const seen = new Map<string, Set<number>>();
  const inBand = (p: PageData, b: Box) => b.y < p.height * 0.13 || bottom(b) > p.height * 0.88;
  const all = pages.map((p) => buildLines(p.words));
  pages.forEach((p, i) => {
    for (const l of all[i]) for (const w of [l, ...l.words]) {
      if (!inBand(p, w.box)) continue;
      const base = norm(w.text);
      // Kelime anahtarlarında konum da eşleşmeli, aksi hâlde sık kelimeler silinir.
      const k = `${base}@${Math.round(w.box.y / 6)}${w === l ? "" : "@" + Math.round(w.box.x / 6)}`;
      if (!seen.has(k)) seen.set(k, new Set());
      seen.get(k)!.add(p.no);
    }
  });
  const limit = Math.max(3, pages.length * 0.25);
  pages.forEach((p, i) => {
    const drop = new Set<Word>();
    for (const l of all[i]) {
      const t = lower(l.text);
      const band = inBand(p, l.box);
      const kL = `${norm(l.text)}@${Math.round(l.box.y / 6)}`;
      if (RE_FOOTER.test(t) || (band && (seen.get(kL)?.size ?? 0) >= limit && !RE_MARKER.test(l.text))) { l.words.forEach((w) => drop.add(w)); continue; }
      if (!band) continue;
      const edge = l.box.y < p.height * 0.07 || bottom(l.box) > p.height * 0.93;
      if (edge && /^[-–\s]*([a-dA-D]|\d{1,3}|sayfa\s*\d+)?[\s\-–|/]*([a-dA-D]|\d{1,3})?[-–\s]*$/i.test(l.text)) { l.words.forEach((w) => drop.add(w)); continue; }
      for (const w of l.words) {
        const k = `${norm(w.text)}@${Math.round(w.box.y / 6)}@${Math.round(w.box.x / 6)}`;
        if ((seen.get(k)?.size ?? 0) >= limit && !/^\d{1,3}\s*[.)]/.test(w.text)) drop.add(w);
      }
    }
    for (const w of drop) erase(p.ink, { x: w.box.x - 2, y: w.box.y - 2, w: w.box.w + 4, h: w.box.h + 4 });
    p.words = p.words.filter((w) => !drop.has(w));
  });
}

/* ---------- Sütun analizi ---------- */

/** Her x için: içerikli satırların yüzde kaçında o x dolu? */
function crossing(ink: InkGrid): { frac: Float32Array; rows: number } {
  const cnt = new Uint32Array(ink.cols);
  let rows = 0;
  for (let y = 0; y < ink.rows; y++) {
    const s = y * ink.cols;
    let any = false;
    for (let x = 0; x < ink.cols; x++) if (ink.data[s + x]) { cnt[x]++; any = true; }
    if (any) rows++;
  }
  return { frac: Float32Array.from(cnt, (c) => c / Math.max(1, rows)), rows };
}

function findGutters(p: PageData, tol: number): number[] {
  const { frac, rows } = crossing(p.ink);
  if (rows < 40) return [];
  const spans: { a: number; b: number }[] = [];
  let a = -1;
  const lo = Math.floor(p.ink.cols * 0.22), hi = Math.ceil(p.ink.cols * 0.78);
  for (let x = lo; x <= hi; x++) {
    const free = x < hi && frac[x] <= tol;
    if (free && a < 0) a = x;
    if (!free && a >= 0) { if ((x - a) * CELL >= 5) spans.push({ a: a * CELL, b: x * CELL }); a = -1; }
  }
  const ok = spans.filter((s) => {
    const mid = (s.a + s.b) / 2;
    const l = p.words.filter((w) => right(w.box) <= mid + 1), r = p.words.filter((w) => w.box.x >= mid - 1);
    const total = inkCount(p.ink, { x: 0, y: 0, w: p.width, h: p.height });
    const li = inkCount(p.ink, { x: 0, y: 0, w: mid, h: p.height });
    if (li < total * 0.08 || total - li < total * 0.08) return false;
    if (l.length < 4 || r.length < 4) return false;
    // Sağ sütunun satırları ortak bir sol kenardan başlamalı.
    const lines = buildLines(r);
    const starts = lines.map((k) => k.box.x);
    const edge = Math.min(...starts);
    return edge - s.b < 30 && starts.filter((x) => x - edge < 24).length >= starts.length * 0.35;
  });
  return pickGutters(ok, p);
}

/** Oluğun iki yanında hizalı soru numarası varsa bu güçlü bir sütun kanıtıdır. */
function markerGutters(p: PageData): number[] {
  const { frac } = crossing(p.ink);
  const starts = p.words.filter((w) => {
    if (!/^\d{1,3}\s*[.)\-]/.test(w.text.trim()) && !(/^\d{1,3}$/.test(w.text.trim()))) return false;
    const mid = w.box.y + w.box.h / 2;
    return !p.words.some((o) => o !== w && o.box.y < mid && bottom(o.box) > mid && right(o.box) <= w.box.x + 1 && w.box.x - right(o.box) < 7);
  });
  const dotted = (w: Word) => /[.)\-]/.test(w.text) || p.words.some((o) => /^[.)\-]/.test(o.text.trim()) && Math.abs(o.box.y - w.box.y) < 3 && o.box.x - right(w.box) < 3 && o.box.x >= w.box.x);
  const xs = starts.filter(dotted).map((w) => w.box.x);
  const out: number[] = [];
  for (const [lo, hi] of [[0.44, 0.6], [0.27, 0.42], [0.6, 0.75]] as const) {
    const near = xs.filter((x) => x > p.width * lo && x < p.width * hi);
    const x = median(near);
    if (!near.length || near.filter((v) => Math.abs(v - x) < 8).length < Math.max(1, near.length * 0.6)) continue;
    // Numaranın solundaki en boş sütun
    const from = Math.ceil((x - 30) / CELL), to = Math.floor((Math.min(...near) - 1) / CELL);
    let best = 1;
    for (let c = from; c < to; c++) best = Math.min(best, frac[c]);
    if (best > 0.33) continue;
    // En boş şeridin ortası: numaraya ya da soldaki metne yapışmasın.
    let run = 0, len = 0, end = from;
    for (let c = from; c < to; c++) { if (frac[c] <= best + 0.012) { if (++run > len) { len = run; end = c; } } else run = 0; }
    const bx = (end - len / 2) * CELL;
    const g = bx;
    if (xs.filter((v) => v < g - 40).length || near.length >= 2) out.push(g);
    if (lo === 0.44 && out.length) return out;
  }
  return out.length === 2 ? out : [];
}

function pickGutters(ok: { a: number; b: number }[], p: PageData): number[] {
  const mids = ok.map((s) => ({ m: (s.a + s.b) / 2 / p.width, w: s.b - s.a }));
  // Üç sütun: 1/3 ve 2/3 civarı; iki sütun: ortaya en yakın oluk.
  const t1 = mids.find((g) => Math.abs(g.m - 1 / 3) < 0.06), t2 = mids.find((g) => Math.abs(g.m - 2 / 3) < 0.06);
  if (t1 && t2) return [t1.m * p.width, t2.m * p.width];
  const c = mids.filter((g) => Math.abs(g.m - 0.5) < 0.1).sort((x, y) => Math.abs(x.m - 0.5) - Math.abs(y.m - 0.5))[0];
  return c ? [c.m * p.width] : [];
}

function detectColumns(pages: PageData[]): number[][] {
  const strict = pages.map((p) => { const m = markerGutters(p); return m.length ? m : findGutters(p, 0.04); });
  const votes = new Map<number, number>();
  strict.forEach((g, i) => { if (pages[i].words.length > 20) votes.set(g.length, (votes.get(g.length) ?? 0) + 1); });
  const main = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  const ref = strict.filter((g) => g.length === main && main > 0);
  /** Metin satırlarının önemli kısmı oluğu kesiyorsa sayfa aslında tek sütunludur. */
  const real = (p: PageData, g: number[]) => {
    if (!g.length || markerGutters(p).length) return g;
    const lines = buildLines(p.words).filter((l) => l.text.length > 8);
    const cut = lines.filter((l) => g.some((x) => l.words.some((w) => w.box.x < x - 3 && right(w.box) > x + 3)
      || (l.words.some((w) => w.box.x > x && w.box.x < x + 9) && l.words.some((w) => right(w.box) < x && right(w.box) > x - 9)))).length;
    return cut > lines.length * 0.22 ? [] : g;
  };
  return pages.map((p, i) => real(p, choose(p, i)));

  function choose(p: PageData, i: number): number[] {
    if (strict[i].length === main || markerGutters(p).length) return strict[i];
    const loose = findGutters(p, 0.3);
    if (main > 0 && loose.length === main) return loose;
    // Belge çoğunlukla çok sütunlu ve bu sayfada az içerik varsa ortak oluğu dene.
    if (main > 0 && ref.length >= 2) {
      const g = ref[0].map((_, k) => median(ref.map((r) => r[k])));
      const { frac } = crossing(p.ink);
      if (g.every((x) => frac[Math.round(x / CELL)] < 0.2)) return g;
    }
    if (main === 0) return pages.length > 2 ? (strict[i].length && findGutters(p, 0.015).length ? strict[i] : []) : strict[i];
    return strict[i];
  }
}

/** Sayfayı okuma sırasına göre parçalara böler: tam genişlik bantları ve aralarındaki sütunlar. */
function toSegments(p: PageData, gutters: number[]): Segment[] {
  const mk = (x0: number, x1: number, y0: number, y1: number): Segment | null => {
    const words = p.words.filter((w) => { const cx = w.box.x + w.box.w / 2, cy = w.box.y + w.box.h / 2; return cx >= x0 && cx < x1 && cy >= y0 && cy < y1; });
    if (!words.length && !tightBox(p.ink, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 })) return null;
    const lines = buildLines(words);
    const xs = lines.map((l) => l.box.x);
    return { page: p, x0, x1, y0, y1, lines, left: xs.length ? Math.min(...xs) : x0 };
  };
  const out: (Segment | null)[] = [];
  if (!gutters.length) return [mk(0, p.width, 0, p.height)].filter((s) => s !== null);
  // Oluğu kesen satır grupları
  const cross: boolean[] = [];
  // Yalnızca oluğun iki yanına da uzanan içerik (başlık, kutu, tam genişlik metin) bant sayılır; lekeler sayılmaz.
  const spans = (r: number, g: number) => {
    const at = r * p.ink.cols, c = Math.round(g / CELL), max = 7 / CELL;
    const reach = (dir: 1 | -1) => { let last = 0; for (let k = 0; k - last <= max && k < 80 / CELL; k++) if (p.ink.data[at + c + dir * k]) last = k; return last * CELL; };
    return reach(1) > 12 && reach(-1) > 12;
  };
  for (let r = 0; r < p.ink.rows; r++) cross.push(gutters.some((g) => spans(r, g)));
  const bands: { a: number; b: number }[] = [];
  for (let r = 0; r < cross.length; r++) if (cross[r]) {
    let a = r, b = r;
    // Bandı, boş satıra kadar iki yöne genişlet.
    while (a > 0 && rowHasInk(p.ink, a - 1, 0, p.width)) a--;
    while (b < cross.length - 1 && rowHasInk(p.ink, b + 1, 0, p.width)) b++;
    const last = bands.at(-1);
    if (last && a * CELL - last.b * CELL < 3) last.b = b; else bands.push({ a, b });
    r = b;
  }
  let y = 0;
  const cols = (y0: number, y1: number) => { let x = 0; for (const g of [...gutters, p.width]) { out.push(mk(x, g, y0, y1)); x = g; } };
  for (const b of bands) {
    const h = (b.b - b.a) * CELL;
    // Çok yüksek "bant" gerçekte taşmış bir şekildir; sütun düzenini bozma.
    if (h > p.height * 0.35) continue;
    const y0 = b.a * CELL, y1 = (b.b + 1) * CELL;
    if (y0 > y) cols(y, y0);
    out.push(mk(0, p.width, y0, y1));
    y = y1;
  }
  cols(y, p.height);
  return out.filter((s) => s !== null);
}

/* ---------- Soru numarası dizisi ---------- */

function markerNumber(text: string): number | null {
  const m = RE_MARKER.exec(text) ?? RE_SORU_ONLY.exec(text);
  if (!m) return null;
  const n = +m[1];
  if (/^\s*(sınav|dönem|sınıf|ünite|tema|hafta|senaryo|bölüm|kitapçık|oturum|yarıyıl)/.test(lower(text.slice(m[0].length)))) return null;
  return n >= 1 && n <= 250 ? n : null;
}

function pickMarkers(cands: Marker[]): Marker[] {
  if (!cands.length) return [];
  const mode = (vals: number[]) => {
    let best = 0, bv = 0;
    for (const v of vals) { const c = vals.filter((o) => Math.abs(o - v) <= 2.5).length; if (c > best) { best = c; bv = v; } }
    return bv;
  };
  const mL = mode(cands.map((c) => c.off)), mR = mode(cands.map((c) => c.offR));
  const abs = (c: Marker) => cands.filter((o) => Math.abs(o.line.box.x - c.line.box.x) <= 3).length >= Math.max(2, cands.length * 0.12);
  const own: number[] = cands.map((c) => (abs(c) || Math.abs(c.off - mL) <= 4 || Math.abs(c.offR - mR) <= 4 ? 1 : -1.6));
  // Aynı sütunda daha solda başka numaralar varsa bu, sorunun içindeki bir maddedir.
  cands.forEach((c, i) => { if (cands.some((o) => o.seg === c.seg && c.line.box.x - o.line.box.x > 9)) own[i] = Math.min(own[i], -0.6); });
  const score: number[] = [], prev: number[] = [];
  let bi = 0;
  cands.forEach((c, i) => {
    score[i] = own[i] - (c.num === 1 ? 0 : Math.min(3, 0.4 * (c.num - 1)));
    prev[i] = -1;
    for (let j = 0; j < i; j++) {
      const d = c.num - cands[j].num;
      let t: number;
      if (d === 1) t = 1.2;
      else if (d > 1) t = d <= 4 ? -0.3 * (d - 1) : -Math.min(12, 0.9 * (d - 1) + 2);
      else if (c.num === 1) t = -3;
      else continue;
      if (score[j] + own[i] + t > score[i]) { score[i] = score[j] + own[i] + t; prev[i] = j; }
    }
    if (score[i] > score[bi]) bi = i;
  });
  const out: Marker[] = [];
  for (let i = bi; i >= 0; i = prev[i]) out.unshift(cands[i]);
  return out;
}

/* ---------- Şıklar ---------- */

const RE_OPT = /(?<=^|\s)\(?([A-E])\s*[)\]]\s*/g;

export function parseOptions(lines: Line[]): { options: DetectedOption[]; stem: string; labels: string[]; lastLine: number } {
  const full: { i: number; text: string }[] = lines.map((l, i) => ({ i, text: l.text }));
  const hits: { letter: string; line: number; start: number; end: number }[] = [];
  for (const { i, text } of full) for (const m of text.matchAll(RE_OPT)) hits.push({ letter: m[1], line: i, start: m.index, end: m.index + m[0].length });
  // Son "A)" ile başlayan ve en çok harfi kapsayan grup.
  let best: typeof hits = [];
  hits.forEach((h, k) => {
    if (h.letter !== "A") return;
    const g = [h];
    for (const o of hits.slice(k + 1)) { if (o.letter === "A") break; if (!g.some((x) => x.letter === o.letter)) g.push(o); }
    if (g.length >= best.length) best = g;
  });
  const letters = best.map((b) => b.letter).sort();
  const contiguous = letters.every((l, i) => l === "ABCDE"[i]);
  if (best.length < 2 || !contiguous) return { options: [], stem: lines.map((l) => l.text).join("\n"), labels: [], lastLine: -1 };
  const first = best[0];
  const stem = [...lines.slice(0, first.line).map((l) => l.text), lines[first.line].text.slice(0, first.start)].join("\n").trim();
  const options = best.map((b, i) => {
    const n = best[i + 1];
    let text = n && n.line === b.line ? lines[b.line].text.slice(b.end, n.start) : lines[b.line].text.slice(b.end);
    const until = n ? n.line : lines.length;
    if (!n || n.line !== b.line) for (let k = b.line + 1; k < until; k++) text += " " + lines[k].text;
    return { label: b.letter, text: text.trim() };
  }).sort((a, b) => a.label.localeCompare(b.label));
  return { options, stem, labels: letters, lastLine: Math.max(...best.map((b) => b.line)) };
}

/* ---------- Cevap anahtarı ---------- */

function readAnswerKey(pages: PageData[]): { keyPages: Set<number>; tests: Map<number, string>[] } {
  const keyPages = new Set<number>();
  const tests: Map<number, string>[] = [];
  for (const p of pages) {
    const lines = buildLines(p.words);
    if (!lines.some((l) => RE_KEY.test(lower(l.text)))) continue;
    const pairs: { n: number; a: string; x: number; y: number }[] = [];
    for (const l of lines) {
      const ws = l.words.filter((w) => w.text.trim());
      ws.forEach((w, i) => {
        const one = /^(\d{1,3})\s*[.)\-:]?\s*([A-E])$/.exec(w.text.trim());
        if (one) return void pairs.push({ n: +one[1], a: one[2], x: w.box.x, y: w.box.y });
        const num = /^(\d{1,3})\s*[.)\-:]?$/.exec(w.text.trim()), nx = ws[i + 1];
        if (num && nx && /^[.)\-:]?\s*[A-E]$/.test(nx.text.trim()) && nx.box.x - right(w.box) < 60)
          pairs.push({ n: +num[1], a: nx.text.trim().slice(-1), x: w.box.x, y: w.box.y });
      });
    }
    if (pairs.length < 5) continue;
    keyPages.add(p.no);
    const cols: (typeof pairs)[] = [];
    for (const q of [...pairs].sort((a, b) => a.x - b.x)) {
      const c = cols.find((k) => Math.abs(median(k.map((z) => z.x)) - q.x) < 14);
      if (c) c.push(q); else cols.push([q]);
    }
    let cur = tests.at(-1);
    for (const c of cols) for (const q of c.sort((a, b) => a.y - b.y)) {
      if (!cur || cur.has(q.n)) tests.push((cur = new Map()));
      cur.set(q.n, q.a);
    }
  }
  return { keyPages, tests };
}

/** Sınav kuralları / uyarı sayfaları numaralı madde içerir ama soru içermez. */
function isRulesPage(p: PageData) {
  const t = lower(p.words.map((w) => w.text).join(" ")).replace(/\s+/g, " ");
  const hits = [/uyarıları/, /sınav başlamadan/, /salon görevli/, /cevap kâğıdı/, /kopya/, /geçersiz say/].filter((r) => r.test(t)).length;
  return hits >= 3 && !/(^|\s)b\s*\)/.test(t);
}

/* ---------- Ana akış ---------- */

export function detectQuestions(input: PageData[]): DetectionResult {
  const warnings: string[] = [];
  const { keyPages, tests: key } = readAnswerKey(input);
  const pages = input.filter((p) => !keyPages.has(p.no) && !isRulesPage(p));
  stripRunning(pages);
  // Çizgiler ham maskede bulunur, ama şablon istatistiğini bozmamak için sonradan uygulanır.
  const ruled = pages.map((p) => { const c = { ...p, ink: { ...p.ink, data: p.ink.data.slice() } }; removeRules(c); return c.ink.data; });
  removeTemplateInk(pages);
  pages.forEach((p, i) => { const d = p.ink.data, r = ruled[i]; for (let k = 0; k < d.length; k++) if (!r[k]) d[k] = 0; removeRules(p); dropIsolated(p.ink); });
  const gutters = detectColumns(pages);
  pages.forEach((p, i) => gutters[i].forEach((g) => {
    const mid = (w: Word) => w.box.x + w.box.w / 2;
    const L = Math.max(g - 40, ...p.words.filter((w) => mid(w) < g && right(w.box) < g + 12).map((w) => right(w.box)));
    const R = Math.min(g + 40, ...p.words.filter((w) => mid(w) > g && w.box.x > g - 12).map((w) => w.box.x));
    // Oluğun üstünden geçen satırlar (başlık gibi) korunur; yoksa bant olarak tanınamazlar.
    const over = p.words.filter((w) => w.box.x < g - 2 && right(w.box) > g + 2 || (w.box.x < R - 2 && right(w.box) > L + 2)).map((w) => w.box);
    if (R - L > 3) cleanStrip(p.ink, L, R, (y) => over.some((b) => y >= b.y - 1 && y <= bottom(b) + 1));
  }));
  const segs = pages.flatMap((p, i) => toSegments(p, gutters[i]));

  const cands: Marker[] = [];
  segs.forEach((s, si) => s.lines.forEach((line, li) => {
    let num = markerNumber(line.text);
    // OCR noktayı kaçırabilir: sütunun en solunda tek başına duran sayı da adaydır.
    if (num === null && s.page.source === "ocr" && /^\d{1,2}[,;'"]?$/.test(line.words[0].text) && line.box.x - s.left < 6 && (line.words[1]?.box.x ?? 0) - right(line.words[0].box) > 6) num = parseInt(line.words[0].text, 10) || null;
    if (num === null) return;
    const near = lower([line, s.lines[li + 1]].map((l) => l?.text ?? "").join(" "));
    if (RE_INSTRUCTION.test(near) || RE_SHARED.test(lower(line.text))) return;
    const off = line.box.x - s.left;
    if (off > (s.x1 - s.x0) * 0.25) return;
    cands.push({ seg: si, line, num, off, offR: right(line.words[0].box) - s.left, lineIdx: li });
  }));
  const marks = pickMarkers(cands);

  /** İşaretin üstündeki ilk boş satır: iki soru arasındaki gerçek sınır. */
  const cutAbove = (s: Segment, y: number) => {
    const from = Math.floor((y + 1) / CELL);
    for (let r = from; r > Math.max(s.y0 / CELL, from - 30); r--) if (!rowHasInk(s.page.ink, r, s.x0, s.x1)) return r * CELL;
    return y - 1;
  };
  const region = (s: Segment, y0: number, y1: number): Region | null => {
    const ink = tightBox(s.page.ink, { x: s.x0, y: y0, w: s.x1 - s.x0, h: Math.max(0, y1 - y0) });
    // Metin kutuları her zaman bölgenin içinde kalmalı (ör. şablonla çakışan soru numarası).
    const boxes = s.lines.filter((l) => { const c = l.box.y + l.box.h / 2; return c >= y0 && c < y1; }).map((l) => l.box);
    if (ink) boxes.push(ink);
    if (!boxes.length) return null;
    const bx = Math.max(s.x0, Math.min(...boxes.map((b) => b.x))), by = Math.max(ink ? Math.min(ink.y, y0 + 6) : y0, Math.min(...boxes.map((b) => b.y)));
    const t: Box = { x: bx, y: by, w: Math.min(s.x1, Math.max(...boxes.map(right))) - bx, h: Math.min(y1 + 1, Math.max(...boxes.map(bottom))) - by };
    if (t.h < 4 || t.w < 6) return null;
    // Güvenlik payı: komşu içeriğe girmeyecek kadar.
    let y = Math.min(t.y, Math.max(y0, 0));
    while (y > t.y - PAD && y > 0 && !rowHasInk(s.page.ink, Math.floor(y / CELL) - 1, s.x0, s.x1)) y -= CELL;
    y = Math.max(y, t.y - PAD, 0);
    const x = Math.max(0, t.x - PAD);
    return { page: s.page.no, x, y, w: Math.min(s.page.width, right(t) + PAD) - x, h: Math.min(y1 + 1, bottom(t) + PAD, s.page.height) - y };
  };
  const isStop = (t: string) => RE_END.test(t) || RE_INSTRUCTION.test(t);
  const isHeading = (l: Line, s: Segment) => {
    const t = l.text.trim(), letters = t.replace(/[^\p{L}]/gu, "");
    const centered = Math.abs(l.box.x + l.box.w / 2 - (s.x0 + s.x1) / 2) < 25;
    return letters.length >= 4 && letters === letters.toLocaleUpperCase("tr") && (centered || /(TEST|BÖLÜM|KISIM)/.test(t));
  };

  const questions: DetectedQuestion[] = [];
  const shared: { from: number; to: number; test: number; regions: Region[] }[] = [];
  let test = 0;
  marks.forEach((m, mi) => {
    if (mi && m.num <= marks[mi - 1].num) test++;
    const next = marks[mi + 1];
    const regions: Region[] = [], lines: Line[] = [], notes: string[] = [];
    let complete = false, sharedOpen: (typeof shared)[number] | null = null, stopped = false, tight = false;
    for (let si = m.seg; si <= (next ? next.seg : segs.length - 1); si++) {
      const s = segs[si];
      const y0 = si === m.seg ? cutAbove(s, m.line.box.y) : s.y0;
      const y1 = next && si === next.seg ? cutAbove(s, next.line.box.y) : s.y1;
      if (y1 - y0 < 2) continue;
      if (si === m.seg && rowHasInk(s.page.ink, Math.floor(y0 / CELL), s.x0, s.x1)) tight = true;
      const own = s.lines.filter((l) => { const c = l.box.y + l.box.h / 2; return c >= y0 && c < y1; });
      if (sharedOpen) { const r = region(s, y0, y1); if (r) sharedOpen.regions.push(r); continue; }
      if (stopped) continue;

      // Bu parçadaki kesme noktası: ortak metin, test sonu, yönerge ya da şıklar bittikten sonra başlık.
      let cut = y1, opens: RegExpExecArray | null = null;
      for (let k = 0; k < own.length; k++) {
        const l = own[k];
        if (l === m.line) continue;
        const t = lower(l.text), t2 = lower(l.text + " " + (own[k + 1]?.text ?? ""));
        const sh = RE_SHARED.exec(t) ?? (RE_SHARED.exec(t2)?.index ?? 99) < 4 ? RE_SHARED.exec(t2) : null;
        const doneHere = complete || parseOptions([...lines, ...own.slice(0, k)]).options.length >= 3;
        if (sh && +sh[1] > m.num && +sh[2] > +sh[1] && +sh[2] - +sh[1] < 12) { cut = cutAbove(s, l.box.y); opens = sh; break; }
        if (isStop(t) || (doneHere && isHeading(l, s))) { cut = cutAbove(s, l.box.y); stopped = true; break; }
      }
      const mine = own.filter((l) => l.box.y + l.box.h / 2 < cut);
      if (si > m.seg && complete) {
        // Şıkları tamamlanmış soruya yeni sütundan içerik eklenmez.
        if (!opens && region(s, y0, cut) && mine.length) notes.push("Sonraki sütunda bu soruya bağlanmayan içerik var.");
      } else {
        const r = region(s, y0, cut);
        const meaningful = r && (mine.length > 0 || r.h > 18);
        if (r && meaningful) {
          regions.push(r);
          lines.push(...mine);
          if (si > m.seg) notes.push(segs[m.seg].page.no === s.page.no ? "Soru sonraki sütunda devam ediyor." : "Soru sonraki sayfada devam ediyor.");
        }
      }
      complete = complete || parseOptions(lines).options.length >= 4;
      if (opens) {
        sharedOpen = { from: +opens[1], to: +opens[2], test, regions: [] };
        shared.push(sharedOpen);
        const r = region(s, cut, y1);
        if (r) sharedOpen.regions.push(r);
      }
    }
    if (!regions.length) return;
    const po = parseOptions(lines);
    const stem = po.stem.replace(RE_MARKER, "").replace(RE_SORU_ONLY, "").trim();
    if (tight) notes.push("Üstteki içerikle arasında boşluk yok; sınırı kontrol edin.");
    questions.push({
      order: questions.length, number: m.num, test, regions, sharedRegions: [], text: stem, options: po.options,
      answer: null, cropConfidence: 1, textConfidence: 1, warnings: notes,
    });
  });

  // İlk sorudan önceki ortak metin
  if (marks.length) {
    for (let si = 0; si <= marks[0].seg; si++) {
      const s = segs[si];
      const li = s.lines.findIndex((l) => RE_SHARED.test(lower(l.text)));
      const sh = li >= 0 ? RE_SHARED.exec(lower(s.lines[li].text)) : null;
      if (!sh || +sh[1] !== marks[0].num) continue;
      const regions: Region[] = [];
      for (let k = si; k <= marks[0].seg; k++) {
        const r = region(segs[k], k === si ? cutAbove(s, s.lines[li].box.y) : segs[k].y0, k === marks[0].seg ? cutAbove(segs[k], marks[0].line.box.y) : segs[k].y1);
        if (r) regions.push(r);
      }
      shared.push({ from: +sh[1], to: +sh[2], test: 0, regions });
      break;
    }
  }
  for (const sh of shared) for (const q of questions) {
    // Yeni testin ilk sorusundan önce gelen ortak metin bir sonraki teste aittir.
    const sameTest = q.test === sh.test || (q.test === sh.test + 1 && sh.from === 1);
    if (sameTest && q.number >= sh.from && q.number <= sh.to) q.sharedRegions = sh.regions;
  }

  // Bantlara bölünmüş ama aslında bitişik olan bölgeleri tek kutuda topla.
  const hit = (a: Region, b: Region) => a.page === b.page && Math.min(right(a), right(b)) - Math.max(a.x, b.x) > 3 && Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y) > 3;
  for (const q of questions) for (const list of [q.regions, q.sharedRegions]) {
    for (const page of new Set(list.map((r) => r.page))) {
      const same = list.filter((r) => r.page === page);
      if (same.length < 2) continue;
      const x = Math.min(...same.map((r) => r.x)), y = Math.min(...same.map((r) => r.y));
      const u: Region = { page, x, y, w: Math.max(...same.map(right)) - x, h: Math.max(...same.map(bottom)) - y };
      if (questions.some((o) => (o !== q && o.regions.some((r) => hit(r, u))) || (o.sharedRegions !== list && o.sharedRegions.some((r) => hit(r, u))) || (list !== q.regions && o === q && o.regions.some((r) => hit(r, u))))) continue;
      list.splice(list.indexOf(same[0]), 1, u);
      for (const r of same.slice(1)) list.splice(list.indexOf(r), 1);
      if (list.length === 1) q.warnings = q.warnings.filter((w) => w !== "Soru sonraki sütunda devam ediyor.");
    }
  }

  scoreQuestions(questions, input, warnings);
  if (key.length) {
    const testCount = (questions.at(-1)?.test ?? 0) + 1;
    if (key.length === testCount || testCount === 1) for (const q of questions) q.answer = key[q.test]?.get(q.number) ?? null;
    else warnings.push("Cevap anahtarı bulundu ancak testlerle güvenli biçimde eşleştirilemedi; cevapları elle girin.");
  }
  if (!questions.length) warnings.push("Soru numarası algılanamadı.");
  return { questions, warnings, columns: Math.max(1, ...gutters.map((g) => g.length + 1)), answerKeyFound: key.length > 0 };
}

const RE_ODD = /[\uE000-\uF8FF\uFFFD\u25A1]/;

function scoreQuestions(qs: DetectedQuestion[], pages: PageData[], warnings: string[]) {
  const counts = qs.map((q) => q.options.length).filter((n) => n >= 3);
  const typical = counts.length >= qs.length * 0.5 ? [3, 4, 5].sort((a, b) => counts.filter((c) => c === b).length - counts.filter((c) => c === a).length)[0] : 0;
  const src = new Map(pages.map((p) => [p.no, p.source]));
  qs.forEach((q, i) => {
    let c = 0.97, t = 0.95;
    const prev = qs[i - 1];
    if (prev && prev.test === q.test && q.number - prev.number > 1) {
      const miss = Array.from({ length: q.number - prev.number - 1 }, (_, k) => prev.number + 1 + k).join(", ");
      warnings.push(`${prev.number}. sorudan sonra ${miss} numaralı soru algılanamadı.`);
      prev.warnings.push(`Bu alanın içinde ${miss}. soru da olabilir.`);
      prev.cropConfidence = Math.min(prev.cropConfidence, 0.5);
    }
    if (typical && q.options.length !== typical) { c -= 0.3; t -= 0.35; q.warnings.push(q.options.length ? `${typical} yerine ${q.options.length} şık algılandı.` : "Şıklar metin olarak algılanamadı."); }
    if (q.regions.length > 1) c -= 0.08;
    if (q.warnings.some((w) => w.startsWith("Üstteki"))) c -= 0.25;
    if (q.warnings.some((w) => w.startsWith("Sonraki sütunda bu"))) c -= 0.15;
    const p = pages.find((x) => x.no === q.regions[0].page)!;
    if (q.regions.some((r) => r.h > p.height * 0.8 && r.w > p.width * 0.8)) c -= 0.2;
    if (q.regions.some((r) => src.get(r.page) === "ocr")) { c -= 0.08; t -= 0.2; }
    const all = q.text + q.options.map((o) => o.text).join(" ");
    if (RE_ODD.test(all)) { t -= 0.4; q.warnings.push("Bazı semboller metne çevrilemedi; orijinal görseli kontrol edin."); }
    if (/[√∑∫π²³]|\d\s*[+=×÷·]\s*\d/.test(all) || q.options.some((o) => /^\s*$/.test(o.text))) t -= 0.25;
    q.cropConfidence = Math.min(q.cropConfidence, Math.max(0.1, +c.toFixed(2)));
    q.textConfidence = Math.max(0.1, +t.toFixed(2));
  });
}
