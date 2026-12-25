import "server-only";
import path from "node:path"; import PDFDocument from "pdfkit"; import SVGtoPDF from "svg-to-pdfkit";
import { boyut, sayfaSvg, type Sayfa } from "./sahne";
const F: Record<string, string> = { baslik: "Baloo2_700Bold", metin: "Nunito_400Regular", kalin: "Nunito_700Bold" }, MM = 72 / 25.4;
/** Sahne sayfalarını gerçek ölçüyle, fontları gömülü, seçilebilir metinli PDF'e çevirir. */
export function sahnePdf(sayfalar: Sayfa[], baslik: string, o: { numara?: number } = {}): Promise<Buffer> {
  const d = new PDFDocument({ autoFirstPage: false, margin: 0, info: { Title: baslik, Creator: "", Producer: "" } }), b: Buffer[] = []; for (const [k, f] of Object.entries(F)) d.registerFont(k, path.join(process.cwd(), "assets/fonts", `${f}.ttf`));
  const son = new Promise<Buffer>((ok, hata) => { d.on("data", (x: Buffer) => b.push(x)); d.on("end", () => ok(Buffer.concat(b))); d.on("error", hata); });
  sayfalar.forEach((s, i) => { const { W, H } = boyut(s); d.addPage({ size: [W * MM, H * MM], margin: 0 }); SVGtoPDF(d, sayfaSvg(s), 0, 0, { width: W * MM, height: H * MM, assumePt: true, fontCallback: (a: string) => (F[a] ? a : "metin"), warningCallback() {} });
    if (o.numara !== undefined && i >= o.numara) d.font("metin").fontSize(9).fillColor("#6b6e80").text(String(i + 1), 0, H * MM - 20, { width: W * MM, align: "center", lineBreak: false }); });
  d.end(); return son;
}
