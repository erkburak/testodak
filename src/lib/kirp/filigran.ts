/**
 * Soru görselinden filigranı (yazının arkasındaki soluk ya da gri baskıyı) siler. Saf piksel işlemidir, sunucuda çalışır.
 * İki ipucu kullanır: aynı kitapçığın başka sayfalarında aynı yerde duran baskı (katman) ve görselin içindeki düz, yazıdan açık, yazının altından geçen lekeler.
 * Çerçeveli ya da dikdörtgen dolgular (grafik sütunu, tablo başlığı) filigran sayılmaz.
 */
export interface Resim { px: Uint8ClampedArray; w: number; h: number }
export interface FiligranSonuc { px: Uint8ClampedArray; /** Silinen alanın görsele oranı */ oran: number }
const lum = (p: Uint8ClampedArray, i: number) => (p[i] * 3 + p[i + 1] * 6 + p[i + 2]) / 10;
const enUzak = (p: Uint8ClampedArray, i: number, r: number, g: number, b: number) => Math.max(Math.abs(p[i] - r), Math.abs(p[i + 1] - g), Math.abs(p[i + 2] - b));
/** Zemin rengi: açık tonların en sık görüleni. Koyu zeminli görselde null. */
function zeminRengi(p: Uint8ClampedArray): [number, number, number] | null {
  const m = new Map<number, [number, number, number, number]>(); let n = 0;
  for (let i = 0; i < p.length; i += 12) { n++; if (lum(p, i) < 190) continue; const k = ((p[i] >> 3) << 10) | ((p[i + 1] >> 3) << 5) | (p[i + 2] >> 3), e = m.get(k); if (e) { e[0]++; e[1] += p[i]; e[2] += p[i + 1]; e[3] += p[i + 2]; } else m.set(k, [1, p[i], p[i + 1], p[i + 2]]); }
  let b: [number, number, number, number] | null = null; for (const e of m.values()) if (!b || e[0] > b[0]) b = e; return b && b[0] > n * 0.15 ? [b[1] / b[0], b[2] / b[0], b[3] / b[0]] : null;
}
/** Maskeyi r piksel genişletir. */
function genislet(m: Uint8Array, w: number, h: number, r: number) {
  const a = new Uint8Array(m.length), o = new Uint8Array(m.length);
  for (let y = 0; y < h; y++) for (let x = 0, s = -1e9; x < w; x++) { if (m[y * w + x]) { s = x; for (let k = Math.max(0, x - r); k < x; k++) a[y * w + k] = 1; } if (x - s <= r) a[y * w + x] = 1; }
  for (let x = 0; x < w; x++) for (let y = 0, s = -1e9; y < h; y++) { if (a[y * w + x]) { s = y; for (let k = Math.max(0, y - r); k < y; k++) o[k * w + x] = 1; } if (y - s <= r) o[y * w + x] = 1; }
  return o;
}
/** Öbür sayfalarda da aynı yerde duran baskının maskesi; görselle örtüşmüyorsa null. */
function katmanIzi(p: Uint8ClampedArray, k: Uint8ClampedArray, w: number, h: number): Uint8Array | null {
  const N = w * h, iz = new Uint8Array(N), koyu = new Uint8Array(N); for (let i = 0; i < N; i++) { const v = lum(k, i * 4); if (v < 120) koyu[i] = 1; else if (v < 247) iz[i] = 1; }
  // Soru numarası ve satırlar her sayfada aynı yere denk gelebilir: koyu yazı, çevresi ve küçük kırıntılar filigran değildir.
  const yakin = genislet(koyu, w, h, 4); for (let i = 0; i < N; i++) if (yakin[i]) iz[i] = 0;
  const gor = new Uint8Array(N); for (let s = 0; s < N; s++) { if (!iz[s] || gor[s]) continue; const l = [s]; gor[s] = 1; for (let a = 0; a < l.length; a++) { const i = l[a], x = i % w; for (const [q, ok] of [[i - 1, x > 0], [i + 1, x < w - 1], [i - w, i >= w], [i + w, i < N - w]] as [number, boolean][]) if (ok && iz[q] && !gor[q]) { gor[q] = 1; l.push(q); } } if (l.length < 150) for (const i of l) iz[i] = 0; }
  let n = 0, uyan = 0; for (let i = 0; i < N; i++) if (iz[i]) { n++; if (lum(p, i * 4) <= lum(k, i * 4) + 14) uyan++; } return n < 60 || uyan < n * 0.7 ? null : iz; }
/** Şablondaki tonla aynı kalan pikselleri kâğıt rengine döndürür. Üstünü kapatan şekle (renkli kutu gibi) dokunmaz. */
function katmanSil(p: Uint8ClampedArray, k: Uint8ClampedArray, iz: Uint8Array, w: number, h: number, [R, G, B]: [number, number, number], silinen: Uint8Array) {
  const kenar = genislet(iz, w, h, 1), src = p.slice(), koyu = new Uint8Array(w * h); for (let i = 0; i < koyu.length; i++) if (lum(src, i * 4) < 110) koyu[i] = 1; const yazi = genislet(koyu, w, h, 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, j = i * 4; if (!kenar[i]) continue; let r = 255, g = 255, b = 255; for (let a = Math.max(0, y - 1); a <= Math.min(h - 1, y + 1); a++) for (let c = Math.max(0, x - 1); c <= Math.min(w - 1, x + 1); c++) { const q = (a * w + c) * 4; if (lum(k, q) < (r * 3 + g * 6 + b) / 10) { r = k[q]; g = k[q + 1]; b = k[q + 2]; } }
    // Zeminle ton arasındaki her değer filigranın kendisi ya da yumuşak kenarıdır; tonla siyah arasındaki ise üstündeki yazıdır.
    const t = Math.min(1.2, (R + G + B - src[j] - src[j + 1] - src[j + 2]) / Math.max(1, R + G + B - r - g - b)), m = (src[j] + src[j + 1] + src[j + 2]) / Math.max(1, r + g + b);
    if (Math.max(Math.abs(R - src[j] - t * (R - r)), Math.abs(G - src[j + 1] - t * (G - g)), Math.abs(B - src[j + 2] - t * (B - b))) < 14 && t < 1.15 && !yazi[i]) { if (t > 0.02) silinen[i] = 1; p[j] = R; p[j + 1] = G; p[j + 2] = B; }
    else if (m < 1 && Math.max(Math.abs(src[j] - m * r), Math.abs(src[j + 1] - m * g), Math.abs(src[j + 2] - m * b)) < 14) { silinen[i] = 1; p[j] = m * R; p[j + 1] = m * G; p[j + 2] = m * B; } }
}
interface Leke { px: number[]; duz: number; r: number; g: number; b: number; x0: number; y0: number; x1: number; y1: number; koyu: number; cevre: number; /** Çevresinde kendinden belirgin koyu şekil bulunan kenar */ komsu: number; kenarda: boolean }
export function filigranSil({ px: src, w, h }: Resim, o: { katman?: Uint8ClampedArray | null; /** Öğretmenin dokunduğu yer (0–1) */ nokta?: { x: number; y: number } | null } = {}): FiligranSonuc {
  const p = src.slice(), N = w * h, silinen = new Uint8Array(N), bg = zeminRengi(p), iz = o.katman && o.katman.length === p.length ? katmanIzi(p, o.katman, w, h) : null, bitir = () => { if (iz && bg) katmanSil(p, o.katman!, iz, w, h, bg, silinen); let n = 0; for (let i = 0; i < N; i++) if (silinen[i]) n++; return { px: p, oran: n / N }; };
  if (!bg) return bitir(); const [R, G, B] = bg, L = new Uint8Array(N); for (let i = 0; i < N; i++) L[i] = lum(p, i * 4);
  const bgL = (R * 3 + G * 6 + B) / 10, hist = new Uint32Array(256); let koyuN = 0; for (let i = 0; i < N; i++) if (L[i] < bgL - 90) { hist[L[i]]++; koyuN++; } let T = 0; for (let s = 0; T < 255; T++) if ((s += hist[T]) >= Math.max(1, koyuN * 0.03)) break; if (!koyuN) T = 0; T = Math.min(T, 110);
  // Dokunulan yerin rengi: çevresindeki en düz pikselin tonu.
  let hedef: [number, number, number] | null = null;
  if (o.nokta) { const cx = Math.round(o.nokta.x * (w - 1)), cy = Math.round(o.nokta.y * (h - 1)); let en = 1e9; for (let y = Math.max(1, cy - 5); y <= Math.min(h - 2, cy + 5); y++) for (let x = Math.max(1, cx - 5); x <= Math.min(w - 2, cx + 5); x++) { const i = y * w + x; if (enUzak(p, i * 4, R, G, B) < 6) continue; let a = 255, b = 0; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) { const v = L[i + k * w + j]; if (v < a) a = v; if (v > b) b = v; } const s = (b - a) * 3 + Math.hypot(x - cx, y - cy); if (s < en) { en = s; hedef = [p[i * 4], p[i * 4 + 1], p[i * 4 + 2]]; } } if (!hedef) return bitir(); }
  const hL = hedef ? (hedef[0] * 3 + hedef[1] * 6 + hedef[2]) / 10 : 0; if (hedef && hL < T + 24) return bitir();
  const esik = hedef ? Math.min(T + (bgL - T) * 0.34, (T + hL) / 2) : T + (bgL - T) * 0.34, koyu = new Uint8Array(N), aday = new Uint8Array(N), duz = new Uint8Array(N);
  for (let i = 0; i < N; i++) { if (L[i] < esik) koyu[i] = 1; else if (enUzak(p, i * 4, R, G, B) > 7) aday[i] = 1; }
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (!aday[i]) continue; let a = 255, b = 0; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) { const v = L[i + k * w + j]; if (koyu[i + k * w + j]) { b = 999; } if (v < a) a = v; if (v > b) b = v; } if (b - a <= 13) duz[i] = 1; }
  // Harflerin yumuşatılmış kenarları gri görünür; düz değilse ve koyu yazıya bitişikse leke sayılmaz.
  const yazi = genislet(koyu, w, h, 2); for (let i = 0; i < N; i++) if (aday[i] && yazi[i] && !duz[i]) aday[i] = 0;
  const no = new Int32Array(N).fill(-1), L2: Leke[] = [];
  for (let s = 0; s < N; s++) {
    if (!duz[s] || no[s] >= 0) continue; const e: Leke = { px: [s], duz: 0, r: 0, g: 0, b: 0, x0: w, y0: h, x1: 0, y1: 0, koyu: 0, cevre: 0, komsu: 0, kenarda: false }, id = L2.length, R0 = p[s * 4], G0 = p[s * 4 + 1], B0 = p[s * 4 + 2], dr = R0 - R, dg = G0 - G, db = B0 - B, dd = dr * dr + dg * dg + db * db; no[s] = id;
    // Düz olmayan piksel ancak zeminle lekenin rengi arasında bir tondaysa (yumuşak kenar) lekeye katılır; şeklin gölgesi katılmaz.
    const gecis = (j: number) => { const x = p[j] - R, y = p[j + 1] - G, z = p[j + 2] - B, t = (x * dr + y * dg + z * db) / dd; return t > -0.1 && t < 1.15 && Math.max(Math.abs(x - t * dr), Math.abs(y - t * dg), Math.abs(z - t * db)) < 16; };
    for (let k = 0; k < e.px.length; k++) { const i = e.px[k], x = i % w, y = (i / w) | 0; if (x < e.x0) e.x0 = x; if (x > e.x1) e.x1 = x; if (y < e.y0) e.y0 = y; if (y > e.y1) e.y1 = y; if (duz[i]) { e.duz++; e.r += p[i * 4]; e.g += p[i * 4 + 1]; e.b += p[i * 4 + 2]; } if (x < 3 || y < 3 || x > w - 4 || y > h - 4) e.kenarda = true;
      for (const [q, ok] of [[i - 1, x > 0], [i + 1, x < w - 1], [i - w, y > 0], [i + w, y < h - 1]] as [number, boolean][]) { if (!ok) continue; if (aday[q]) { if (no[q] < 0 && (duz[q] ? enUzak(p, q * 4, R0, G0, B0) < 26 : gecis(q * 4))) { no[q] = id; e.px.push(q); } else if (no[q] !== id && enUzak(p, q * 4, R, G, B) > enUzak(p, s * 4, R, G, B) + 45) e.komsu++; } else { e.cevre++; if (yazi[q]) e.koyu++; } } }
    if (e.duz) { e.r /= e.duz; e.g /= e.duz; e.b /= e.duz; } L2.push(e);
  }
  // Çok soluk tonlar (renk geçişli logolar) tek filigran sayılır.
  const soluk = (e: { r: number; g: number; b: number }) => Math.max(Math.abs(e.r - R), Math.abs(e.g - G), Math.abs(e.b - B)) < 42;
  // Aynı tondaki lekeler birlikte değerlendirilir: yazı, filigranı parçalara böler.
  const gruplar: { l: Leke[]; r: number; g: number; b: number }[] = []; for (const e of [...L2].sort((a, b) => b.duz - a.duz)) { if (e.duz < 6) continue; const cok = !hedef && soluk(e), g = gruplar.find((q) => (cok && soluk(q)) || Math.max(Math.abs(q.r - e.r), Math.abs(q.g - e.g), Math.abs(q.b - e.b)) < 13); if (g) g.l.push(e); else gruplar.push({ l: [e], r: e.r, g: e.g, b: e.b }); }
  const yaziN = Math.max(1, koyuN), hit: { e: Leke; g: (typeof gruplar)[number] }[] = [];
  for (const g of gruplar) {
    if (hedef) { if (Math.max(Math.abs(g.r - hedef[0]), Math.abs(g.g - hedef[1]), Math.abs(g.b - hedef[2])) < 20) for (const e of g.l) hit.push({ e, g }); continue; }
    const dolgu = (e: Leke) => { const a = (e.x1 - e.x0 + 1) * (e.y1 - e.y0 + 1); let n = e.px.length; if (a > 400) { n = 0; for (let y = e.y0; y <= e.y1; y += 2) for (let x = e.x0; x <= e.x1; x += 2) { const i = y * w + x; if (aday[i] || koyu[i] || yazi[i]) n += 4; } } return n / a; };
    // Çerçeveli şeklin dolgusu kâğıda hiç değmez; yazının böldüğü filigran değer.
    const cerceveli = (e: Leke) => e.cevre - e.koyu < (e.x1 - e.x0 + e.y1 - e.y0) * 0.24;
    const golge = (e: Leke) => e.komsu > (e.cevre + e.komsu) * 0.25, buyuk = g.l.filter((e) => e.duz > 60), sekil = buyuk.filter((e) => e.duz > 250 && (dolgu(e) > 0.88 || cerceveli(e) || golge(e))), serbest = buyuk.filter((e) => !sekil.includes(e)), alan = (l: Leke[]) => l.reduce((n, e) => n + e.duz, 0), A = alan(serbest);
    if (A < Math.max(300, N * 0.0012) || A < alan(sekil) * 1.2) continue;
    const m = new Uint8Array(N); for (const e of serbest) for (const i of e.px) m[i] = 1; const yakin = genislet(m, w, h, 4); let ust = 0; for (let i = 0; i < N; i++) if (koyu[i] && yakin[i]) ust++;
    const x0 = Math.min(...serbest.map((e) => e.x0)), x1 = Math.max(...serbest.map((e) => e.x1)), y0 = Math.min(...serbest.map((e) => e.y0)), y1 = Math.max(...serbest.map((e) => e.y1)), acik = (g.r * 3 + g.g * 6 + g.b) / 10 > bgL - 90;
    let ortak = 0; if (iz) for (const e of serbest) for (const i of e.px) ortak += iz[i]; const yaygin = (x1 - x0) * (y1 - y0) > N * 0.25, puan = (ortak > A * 0.3 ? 4 : 0) + (serbest.some((e) => e.kenarda) ? 2 : 0) + (ust > yaziN * 0.03 ? 2 : ust > yaziN * 0.015 ? 1 : 0) + (acik ? 1 : 0) + (yaygin ? 1 : 0) + (yaygin && serbest.length > 2 && A > N * 0.03 ? 1 : 0); if (puan < 4) continue;
    // Tablo çizgisine değen parça gölge gibi görünür; rengi filigranla birebir aynı ve düzse yine filigrandır.
    const ayni = (e: Leke) => e.duz > e.px.length * 0.5 && Math.max(Math.abs(e.r - g.r), Math.abs(e.g - g.g), Math.abs(e.b - g.b)) < 6;
    for (const e of g.l) if ((!golge(e) || ayni(e)) && !(sekil.includes(e) && e.duz > N * 0.004 && dolgu(e) > 0.93)) hit.push({ e, g });
  }
  if (!hit.length) return bitir();
  const ton = new Int32Array(N).fill(-1), sil = new Uint8Array(N); hit.forEach(({ e }, k) => { for (const i of e.px) { sil[i] = 1; ton[i] = k; } });
  // Harflerin arasında kalan küçük cepler düz leke sayılmaz; silinen alanın yakınında, aynı tonda ve en az 2×2 piksellikse onlar da silinir.
  const cevre = genislet(sil, w, h, 24), ilk = new Map<(typeof gruplar)[number], number>(); hit.forEach(({ g }, k) => { if (!ilk.has(g)) ilk.set(g, k); });
  for (const [g, k] of ilk) { const uy = (i: number) => cevre[i] && !koyu[i] && !(no[i] >= 0 && L2[no[i]].duz > 60) && enUzak(p, i * 4, g.r, g.g, g.b) < 9; for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) { const i = y * w + x; if (uy(i) && uy(i + 1) && uy(i + w) && uy(i + w + 1)) for (const q of [i, i + 1, i + w, i + w + 1]) if (!sil[q]) { sil[q] = 1; ton[q] = k; } } }
  // Lekenin rengi komşu yazı piksellerine taşınır; yazının kenarındaki gri, o renge bölünerek temizlenir.
  let uc: number[] = []; for (let i = 0; i < N; i++) if (ton[i] >= 0) uc.push(i);
  for (let d = 0; d < 4; d++) { const y: number[] = []; for (const i of uc) { const x = i % w; for (const [q, ok] of [[i - 1, x > 0], [i + 1, x < w - 1], [i - w, i >= w], [i + w, i < N - w]] as [number, boolean][]) if (ok && ton[q] < 0) { ton[q] = ton[i]; y.push(q); } } uc = y; }
  for (let i = 0; i < N; i++) { if (ton[i] < 0) continue; const { g } = hit[ton[i]], j = i * 4; silinen[i] = 1; if (sil[i] || (!yazi[i] && enUzak(p, j, R, G, B) < Math.max(R - g.r, G - g.g, B - g.b) + 12)) { p[j] = R; p[j + 1] = G; p[j + 2] = B; } else { const a = Math.min(R, (p[j] * R) / Math.max(1, g.r - 5)), b = Math.min(G, (p[j + 1] * G) / Math.max(1, g.g - 5)), c = Math.min(B, (p[j + 2] * B) / Math.max(1, g.b - 5)); /* Renkli çizgi filigranı zaten örter, rengi değiştirilmez */ if (Math.max(a, b, c) - Math.min(a, b, c) < 60) { p[j] = a; p[j + 1] = b; p[j + 2] = c; } } }
  // Kırpma çizgisinin ucunda kalan incecik parçalar düz leke sayılacak kalınlıkta değildir; silinen tonla zemin arasındaysa temizlenir.
  const tonlar = [...new Set(hit.map((x) => x.g))]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (x > 5 && x < w - 6 && y > 5 && y < h - 6) continue; const i = y * w + x, j = i * 4; if (sil[i] || yazi[i] || (no[i] >= 0 && L2[no[i]].duz > 60) || L[i] < esik) continue; const a = R - p[j], b = G - p[j + 1], c = B - p[j + 2]; if (Math.max(a, b, c) < 2) continue;
    if (tonlar.some((g) => { const dr = R - g.r, dg = G - g.g, db = B - g.b, t = (a * dr + b * dg + c * db) / (dr * dr + dg * dg + db * db); return t < 1.1 && Math.max(Math.abs(a - t * dr), Math.abs(b - t * dg), Math.abs(c - t * db)) < 10; })) { silinen[i] = 1; p[j] = R; p[j + 1] = G; p[j + 2] = B; } }
  return bitir();
}
