import { notFound } from "next/navigation"; import { Duzenle } from "@/components/okuloncesi/duzenle"; import { requireOo } from "@/lib/auth"; import { withUser } from "@/lib/db"; import { kayitGetir, parcalar } from "@/lib/okuloncesi/sunucu";
export const metadata = { title: "Çalışma" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireOo(), { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const d = await withUser(u.id, async (tx) => { if (!(await tx`select 1 from preschool_materials where id = ${id}`).length) return null; const k = await kayitGetir(tx, id); return { k, ust: k.parent_id ? (await tx`select title from preschool_materials where id = ${k.parent_id}`)[0]?.title ?? null : null, l: k.kind === "paket" || k.kind === "hafta" ? await parcalar(tx, id) : [] }; }); if (!d) notFound();
  const { updated_at: _, position: __, source: ___, ...k } = d.k; return <Duzenle key={id} k={{ ...k, ust: d.ust }} parcalar={d.l.map(({ id, kind, title, source, params, doc, version }) => ({ id, kind, title, source, params, doc, version }))} />;
}
