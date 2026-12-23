import { createCanvas } from "@napi-rs/canvas";
import { rng } from "@/lib/booklet";
import { formLayout, PAGE, type FormSpec } from "@/lib/optik/form";
import { homography, type Gray, toGray } from "@/lib/optik/oku";
import { renderForm } from "@/lib/optik/pdf";
import { openPdf } from "@/lib/pdf/render";
const S = 8;
export async function blankSheet(f: FormSpec): Promise<Gray> {
  const doc = await openPdf(await renderForm(f, { title: "6. Sınıf Ğüşıöç Deneme Sınavı", school: "Örnek Ortaokulu", subject: "Matematik" })), page = await doc.getPage(1), v = page.getViewport({ scale: (S * 25.4) / 72 }), c = createCanvas(PAGE.w * S, PAGE.h * S), g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: g as never, canvas: null as never, viewport: v }).promise; const r = toGray(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height); await doc.loadingTask.destroy(); return r;
}
/** Kalemle doldurma taklidi: ton, kayma, düzensiz kenar. marks: grup kimliği → işaretlenen sıra(lar) */
export function fillIn(b: Gray, f: FormSpec, marks: Record<string, { i: number; tone?: number; size?: number }[]>, seed = 1): Gray {
  const r = rng(seed), d = Uint8Array.from(b.d); for (const g of formLayout(f).groups) for (const m of marks[g.id] ?? []) { const q = g.bubbles[m.i], R = (m.size ?? 1.9 + r() * 0.4) * S, cx = (q.x + (r() - 0.5) * 0.7) * S, cy = (q.y + (r() - 0.5) * 0.7) * S, tone = m.tone ?? 40 + r() * 70; for (let y = Math.floor(cy - R - 2); y < cy + R + 2; y++) for (let x = Math.floor(cx - R - 2); x < cx + R + 2; x++) if (Math.hypot(x - cx, y - cy) < R * (0.92 + r() * 0.12)) { const p = y * b.w + x; d[p] = Math.min(d[p], tone + r() * 40); } }
  return { w: b.w, h: b.h, d };
}
export interface Shot { w?: number; turn?: number; angle?: number; tilt?: number; curl?: number; /** Kıvrımın aşağı doğru değişimi: 1 → altta ters yöne döner */ twist?: number; light?: number; noise?: number; blur?: number; back?: number }
/** Telefon fotoğrafı taklidi: perspektif, dönme, kıvrım, dengesiz ışık, bulanıklık, kumlanma. */
export function photo(s: Gray, o: Shot, seed = 1): Gray {
  const r = rng(seed), land = (o.turn ?? 0) % 2 === 1, a = o.w ?? 1200, W = land ? Math.round((a * 4) / 3) : a, H = land ? a : Math.round((a * 4) / 3), th = ((o.angle ?? 0) * Math.PI) / 180 + ((o.turn ?? 0) * Math.PI) / 2, k = (a * 0.86) / PAGE.w, t = o.tilt ?? 0;
  const cor = ([[0, 0], [PAGE.w, 0], [PAGE.w, PAGE.h], [0, PAGE.h]] as [number, number][]).map(([x, y]) => { const u = (x - PAGE.w / 2) * k * 0.92, v = (y - PAGE.h / 2) * k * 0.92; return [W / 2 + (u * Math.cos(th) - v * Math.sin(th)) * (1 + (r() - 0.5) * 2 * t), H / 2 + (u * Math.sin(th) + v * Math.cos(th)) * (1 + (r() - 0.5) * 2 * t)] as [number, number]; });
  const inv = homography(cor, [[0, 0], [PAGE.w, 0], [PAGE.w, PAGE.h], [0, PAGE.h]])!, lx = r() * 6.3, d = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const w = inv[6] * x + inv[7] * y + 1; let u = (inv[0] * x + inv[1] * y + inv[2]) / w, v = (inv[3] * x + inv[4] * y + inv[5]) / w; const c = (o.curl ?? 0) * (1 - 2 * (o.twist ?? 0) * Math.max(0, Math.min(1, v / PAGE.h))); u += c * Math.sin((v / PAGE.h) * Math.PI) * 0.5; v += c * Math.sin((u / PAGE.w) * Math.PI); const i = Math.floor(u * S), j = Math.floor(v * S); let p = o.back ?? 90; if (i >= 0 && j >= 0 && i < s.w - 1 && j < s.h - 1) { let n = 0; for (const [e, z] of [[0, 0], [1, 0], [0, 1], [1, 1]]) n += s.d[(j + z) * s.w + i + e]; p = n / 4; } const L = 1 - (o.light ?? 0) * (0.5 + 0.5 * (Math.cos(lx) * (x / W - 0.5) + Math.sin(lx) * (y / H - 0.5)) * 2); d[y * W + x] = 15 + p * 0.85 * L; }
  const b = o.blur ?? 0; let q = d; for (let n = 0; n < b; n++) { const e = new Float32Array(q); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const p = y * W + x; e[p] = (q[p] * 4 + (q[p - 1] + q[p + 1] + q[p - W] + q[p + W]) * 2 + q[p - W - 1] + q[p - W + 1] + q[p + W - 1] + q[p + W + 1]) / 16; } q = e; }
  const z = o.noise ?? 0, out = new Uint8Array(W * H); for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(255, q[i] + (z ? (r() + r() + r() - 1.5) * z * 1.6 : 0))); return { w: W, h: H, d: out };
}
