import { createCanvas } from "@napi-rs/canvas";
import { buildInk } from "@/lib/pdf/ink";
import type { PageData, Word } from "@/lib/pdf/types";

/** Bilinen konumlarda metin çizerek sentetik sayfa üretir (pt cinsinden, 2x çözünürlük). */
export function page(no: number, items: { t: string; x: number; y: number; s?: number }[], draw?: (c: ReturnType<ReturnType<typeof createCanvas>["getContext"]>) => void, W = 595, H = 842): PageData {
  const c = createCanvas(W * 2, H * 2), g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, W * 2, H * 2); g.scale(2, 2); g.fillStyle = "#000";
  const words: Word[] = [];
  for (const { t, x, y, s = 10 } of items) {
    g.font = `${s}px Arial, sans-serif`;
    g.fillText(t, x, y);
    words.push({ text: t, box: { x, y: y - s * 0.8, w: g.measureText(t).width, h: s } });
  }
  draw?.(g);
  return { no, width: W, height: H, words, ink: buildInk(g.getImageData(0, 0, W * 2, H * 2).data, W * 2, H * 2, W, H), source: "metin" };
}
export const mcq = (n: number, x: number, y: number, body = "Aşağıdakilerden hangisi doğrudur?") => [
  { t: `${n}. ${body}`, x, y },
  { t: "A) Bir", x: x + 12, y: y + 18 }, { t: "B) İki", x: x + 80, y: y + 18 },
  { t: "C) Üç", x: x + 12, y: y + 34 }, { t: "D) Dört", x: x + 80, y: y + 34 },
];
