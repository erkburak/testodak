import { z } from "zod"; import { AppError, api, body, uuid } from "@/lib/api"; import { json, withUser } from "@/lib/db"; import { docSema } from "@/lib/okuloncesi/belge"; import { kayitGetir, oo, tarihZ, uyumlu } from "@/lib/okuloncesi/sunucu";
/** İçerik değişikliği sürüm denetimlidir; favori, durum ve plan tarihi sürümü değiştirmez. */
export const PATCH = api(async (req, { user, params }) => {
  oo(user); const id = uuid(params.id), b = await body(req, z.object({ title: z.string().trim().min(1, "Başlık yazın.").max(200).optional(), doc: docSema.optional(), params: z.record(z.string(), z.unknown()).refine((v) => JSON.stringify(v).length < 20000).optional(), version: z.number().int().optional(), status: z.enum(["taslak", "hazir"]).optional(), favorite: z.boolean().optional(), plan_date: tarihZ.nullable().optional(), sira: z.array(z.uuid()).max(60).optional() }));
  return withUser(user.id, async (tx) => {
    const k = await kayitGetir(tx, id); if (b.doc) uyumlu(k.kind, b.doc); if ((b.doc || b.title) && b.version === undefined) throw new AppError("Sürüm bilgisi eksik.");
    if (b.sira) for (const [i, x] of b.sira.entries()) await tx`update preschool_materials set position = ${i} where id = ${x} and parent_id = ${id}`;
    const ic = !!(b.doc || b.title), s = { ...(b.title ? { title: b.title } : {}), ...(b.doc ? { doc: json(b.doc) } : {}), ...(b.params ? { params: json(b.params) } : {}), ...(b.status ? { status: b.status } : {}), ...(b.favorite !== undefined ? { favorite: b.favorite } : {}), ...(b.plan_date !== undefined ? { plan_date: b.plan_date } : {}) }; if (!Object.keys(s).length) return { version: k.version };
    const [r] = await tx`update preschool_materials set ${tx(s as never)}, version = version + ${ic ? 1 : 0} where id = ${id} ${ic ? tx`and version = ${b.version!}` : tx``} returning version`;
    if (!r) throw new AppError("Bu çalışma başka bir sekmede ya da cihazda değiştirildi. Son hâlini görmek için sayfayı yenileyin.", 409); return { version: r.version };
  });
});
/** Çoğaltır; paketse parçalarıyla birlikte. */
export const POST = api(async (req, { user, params }) => {
  oo(user); const id = uuid(params.id), b = await body(req, z.object({ islem: z.literal("cogalt"), plan_date: tarihZ.nullish() }));
  return withUser(user.id, async (tx) => { const k = await kayitGetir(tx, id), [r] = await tx`insert into preschool_materials (owner_id, kind, title, theme, age, doc, params, source, parent_id, position, plan_date, ai) select owner_id, kind, ${b.plan_date ? k.title : `${k.title.slice(0, 190)} (kopya)`}, theme, age, doc, params, source, ${b.plan_date ? null : k.parent_id}, position + 1, ${b.plan_date ?? null}, ai from preschool_materials where id = ${id} returning id`; await tx`insert into preschool_materials (owner_id, kind, title, theme, age, doc, params, source, parent_id, position, ai) select owner_id, kind, title, theme, age, doc, params, source, ${r.id}, position, ai from preschool_materials where parent_id = ${id}`; return { id: r.id }; });
});
export const DELETE = api(async (_r, { user, params }) => { oo(user); const id = uuid(params.id); await withUser(user.id, async (tx) => { const r = await tx`delete from preschool_materials where id = ${id}`; if (!r.count) throw new AppError("Çalışma bulunamadı.", 404); }); });
