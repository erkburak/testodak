import "server-only";
import { AppError } from "../errors";
import type { CurrentUser } from "../auth";
import { withUser } from "../db";
const slug = (s: string) => s.toLocaleLowerCase("tr").replace(/[ğüşıöç]/g, (c) => ({ ğ: "g", ü: "u", ş: "s", ı: "i", ö: "o", ç: "c" })[c]!).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "rapor";
export function needReport(u: CurrentUser) { if (!u.limits.rapor) throw new AppError("PDF ve Excel raporları Öğretmen Pro planında kullanılabilir.", 402); }
export const headOf = async (u: CurrentUser) => ({ teacher: u.name, school: (await withUser(u.id, (tx) => tx`select institution_name from teacher_settings`))[0]?.institution_name ?? "" }) as { teacher: string; school: string };
export const send = (b: Uint8Array, name: string, kind: "pdf" | "xlsx") => new Response(new Uint8Array(b), { headers: { "content-type": kind === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="${slug(name)}.${kind}"`, "cache-control": "no-store" } });
