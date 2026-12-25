import { AppError, api, uuid } from "@/lib/api";
import { dropImages } from "@/lib/belge";
import { withUser } from "@/lib/db";
export const GET = api(async (_r, { user, params }) => { const [r] = await withUser(user.id, (tx) => tx`select id, doc, updated_at from exam_drafts where id = ${uuid(params.id)}`); if (!r) throw new AppError("Taslak bulunamadı.", 404); return { id: r.id, doc: r.doc, surum: new Date(r.updated_at).toISOString() }; });
export const DELETE = api(async (_r, { user, params, token }) => { const [r] = await withUser(user.id, (tx) => tx`delete from exam_drafts where id = ${uuid(params.id)} returning paths`); if (r) await dropImages(token, user.id, r.paths); });
