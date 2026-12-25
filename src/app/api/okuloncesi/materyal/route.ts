import { AppError, api, body, limit } from "@/lib/api"; import { json, withUser } from "@/lib/db"; import { oo, uyumlu, yeniZ } from "@/lib/okuloncesi/sunucu";
export const maxDuration = 60;
/** Yeni üretimi taslak olarak kaydeder; paketlerde parçalar aynı işlemde yazılır. */
export const POST = api(async (req, { user }) => {
  oo(user); await limit(`oo:${user.id}`, 60, 60); const b = await body(req, yeniZ); uyumlu(b.kind, b.doc); b.children.forEach((c) => uyumlu(c.kind, c.doc)); if (b.children.length && b.kind !== "paket" && b.kind !== "hafta") throw new AppError("Yalnızca paketlerin parçası olabilir.");
  return withUser(user.id, async (tx) => {
    const [n] = await tx`select count(*)::int as n from preschool_materials`; if (n.n + b.children.length >= 5000) throw new AppError("Kütüphaneniz doldu (5.000 çalışma). Kullanmadıklarınızı silerek yer açabilirsiniz.");
    if (b.parent_id && !(await tx`select 1 from preschool_materials where id = ${b.parent_id} and kind in ('paket','hafta') and parent_id is null`).length) throw new AppError("Paket bulunamadı.", 404);
    const poz = b.parent_id ? (await tx`select coalesce(max(position), -1) + 1 as p from preschool_materials where parent_id = ${b.parent_id}`)[0].p : 0;
    const [r] = await tx`insert into preschool_materials (owner_id, kind, title, theme, age, doc, params, source, plan_date, parent_id, position, ai) values (${user.id}, ${b.kind}, ${b.title}, ${b.theme}, ${b.age}, ${json(b.doc)}, ${json(b.params)}, ${b.source ?? null}, ${b.plan_date ?? null}, ${b.parent_id ?? null}, ${poz}, ${b.ai}) returning id`;
    for (const [i, c] of b.children.entries()) await tx`insert into preschool_materials (owner_id, kind, title, theme, age, doc, params, source, parent_id, position) values (${user.id}, ${c.kind}, ${c.title}, ${b.theme}, ${b.age}, ${json(c.doc)}, ${json(c.params)}, ${c.source ?? null}, ${r.id}, ${i})`;
    return { id: r.id };
  });
});
