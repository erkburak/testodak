import { notFound } from "next/navigation";
import { aiReady } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { setting } from "@/lib/settings";
import { Workspace, type Doc, type XQ } from "./calisma";
export const metadata = { title: "Belge" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(), { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const d = await withUser(u.id, async (tx) => { const [doc] = await tx`select id, name, status, job_id, page_count, columns, warnings from uploaded_documents where id = ${id}`; if (!doc) return null;
    const pages = await tx`select page_no, path, width, height from document_pages where document_id = ${id} order by page_no`;
    const reg = (s: boolean) => tx`coalesce((select jsonb_agg(jsonb_build_object('page', r.page_no, 'x', r.x, 'y', r.y, 'w', r.w, 'h', r.h) order by r.position) from question_crop_regions r where r.extracted_id = e.id and r.shared = ${s}), '[]')`;
    const qs = await tx`select e.id, number, body, options, answer, image_path, image_w, image_h, shared_path, crop_confidence, text_confidence, warnings, status, question_id, analysis->>'uyari' as note, ${reg(false)} as regions, ${reg(true)} as shared from extracted_questions e where document_id = ${id} order by position`; return { doc, pages, qs }; });
  if (!d) notFound(); return <Workspace doc={d.doc as unknown as Doc} pages={[...d.pages] as never} qs={[...d.qs] as unknown as XQ[]} ai={await aiReady()} cost={(await setting("kredi_maliyetleri")).gorsel_metin} />;
}
