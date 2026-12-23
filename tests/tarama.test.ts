import { createCanvas } from "@napi-rs/canvas";
import PDFDocument from "pdfkit";
import { expect, it } from "vitest";
import { analyze, ScanPause } from "@/lib/pdf/pipeline";
import type { Word } from "@/lib/pdf/types";
/** Metin katmanı olmayan, yalnızca görüntüden oluşan PDF. */
async function scan(pages: number) {
  const d = new PDFDocument({ autoFirstPage: false }), ch: Buffer[] = [], end = new Promise((r) => d.on("end", r)); d.on("data", (c) => ch.push(c));
  for (let p = 0; p < pages; p++) { const c = createCanvas(1240, 1754), g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 1240, 1754); g.fillStyle = "#111"; g.font = "30px Arial, sans-serif"; for (let i = 0; i < 3; i++) { const y = 160 + i * 480; g.fillText(`${p * 3 + i + 1}. Aşağıdaki işlemlerden hangisinin sonucu daha büyüktür?`, 90, y); ["A) 24 elma", "B) 36 armut", "C) 48 kiraz", "D) 60 erik"].forEach((t, k) => g.fillText(t, 130, y + 70 + k * 55)); } d.addPage({ size: [595, 842], margin: 0 }); d.image(await c.encode("png"), 0, 0, { width: 595 }); }
  d.end(); await end; return Buffer.concat(ch);
}
it("taranmış belge süre dolunca durur, okunan sayfaları yeniden okumadan sürer", async () => {
  const data = await scan(2), known = new Map<number, Word[]>(), saved: number[] = [], resume = { known, deadline: Date.now() + 60_000, save: async (no: number, w: Word[]) => { saved.push(no); known.set(no, w); resume.deadline = 0; } };
  await expect(analyze(data, "application/pdf", { maxPages: 5, resume })).rejects.toBeInstanceOf(ScanPause); expect(saved).toEqual([1]);
  resume.deadline = Date.now() + 60_000; const a = await analyze(data, "application/pdf", { maxPages: 5, resume }); expect(saved).toEqual([1, 2]); expect(a.result.questions.map((q) => q.number)).toEqual([1, 2, 3, 4, 5, 6]); expect(a.result.warnings.join()).not.toMatch(/okunamadı/);
}, 90_000);
