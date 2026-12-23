import { api, limit } from "@/lib/api";
import { headOf, needReport, send } from "@/lib/rapor/cikti";
import { who } from "@/lib/rapor/hesap";
import { studentPdf } from "@/lib/rapor/pdf";
import { deleteStudent, loadStudent } from "@/lib/rapor/veri";
import { removeFiles } from "@/lib/storage";
export const GET = api(async (_r, { user, params }) => { needReport(user); await limit(`pdf:${user.id}`, 60, 60, "Çok sık dosya oluşturuyorsunuz. Birkaç saniye bekleyin."); const s = await loadStudent(user.id, params.key); return send(await studentPdf(s, await headOf(user)), `${who(s)} gelisim`, "pdf"); });
export const DELETE = api(async (_r, { user, params, token }) => { await removeFiles(token, await deleteStudent(user.id, params.key)); });
