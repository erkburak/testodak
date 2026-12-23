import { AppError, api, limit } from "@/lib/api";
import { headOf, needReport, send } from "@/lib/rapor/cikti";
import { reportXlsx } from "@/lib/rapor/excel";
import { topicsOf } from "@/lib/rapor/hesap";
import { cardsPdf, reportPdf } from "@/lib/rapor/pdf";
import { loadReport } from "@/lib/rapor/veri";
export const maxDuration = 60;
/** ?bicim=pdf|xlsx|karne &sinif=6-A */
export const GET = api(async (req, { user, params }) => {
  needReport(user); await limit(`pdf:${user.id}`, 60, 60, "Çok sık dosya oluşturuyorsunuz. Birkaç saniye bekleyin."); const q = req.nextUrl.searchParams, cls = q.get("sinif") || null, f = q.get("bicim") ?? "pdf", { head, report } = await loadReport(user.id, params.key, cls); if (!report.rows.length) throw new AppError("Bu rapor için henüz sonuç yok.", 404);
  if (f === "xlsx") return send(await reportXlsx(head, report, cls), `${head.title} rapor`, "xlsx"); if (f === "karne") { const by = new Map(report.rows.map((r) => [r.id, r])); return send(await cardsPdf(head, report, await headOf(user), (id) => { const r = by.get(id)!; return topicsOf([r], report.items.filter((i) => r.per[i.id])); }), `${head.title} ogrenci sonuclari`, "pdf"); }
  if (f !== "pdf") throw new AppError("Bilinmeyen dosya biçimi."); return send(await reportPdf(head, report, cls, await headOf(user)), `${head.title} rapor`, "pdf");
});
